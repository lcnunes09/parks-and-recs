import type { AgentLook } from "./ports.ts";

/**
 * Which teammate takes a new thread (one-teammate-per-thread). Pure: the answer depends only on the sessions'
 * start, end and kind, never on the order notes arrived in or on a clock, so every office and every replay of the
 * same notes seats the same people ("same history, same picture").
 */

/** Spare names for extra teammates, then numbered ("Nova 2"). */
export const EXTRA_NAMES = ["Nova", "Juno", "Milo", "Ada", "Theo", "Lux", "Kai", "Bea"] as const;

/** Extra teammates' ids start like this, so they can never clash with a roster id. */
export const EXTRA_PREFIX = "extra:";

/** One session to seat. `end` is when it stops holding its teammate (see `seatEnd`: its end, a finished report, or quiet time). */
export interface SeatingInput {
  /** The session's key in the engine. */
  readonly key: string;
  readonly sessionId: string;
  /** When this stay began: the first note, or the first note after it had let go of its seat. */
  readonly start: number;
  /** When it stops holding a teammate. Never `Infinity`: a thread waiting for the owner lets go after 4 hours. */
  readonly end: number;
  /**
   * The skill the thread needs: the id of the teammate whose role it named (seat-threads-by-role). Absent when it
   * named none: the thread is then kept on the unknown-work list as a holding place and never guessed.
   */
  readonly skill?: string | undefined;
  /** The regular team for this session's tool: who may take work that names their role (Claude: the build team; Codex: Codex). */
  readonly pool: readonly string[];
  /** The holding place for a thread with no role, in the owner's order (Claude: Sam by default; Codex: Codex). */
  readonly unknown: readonly string[];
  /** The roster kind an extra teammate for this session takes, such as "codex-session" (so it gets that tool's chip). */
  readonly memberKind?: string;
}

/** An extra teammate: a person for one session when the regular team is busy. */
export interface ExtraTeammate {
  readonly name: string;
  readonly look: AgentLook;
  readonly desk: readonly string[];
  /** The roster kind of the tool the session runs in, when it is not Claude (for the tool's chip). */
  readonly kind?: string;
  /** The role (teammate id) they were hired for, such as "builder". */
  readonly skill?: string;
}

/** Where a thread sits. */
export interface Seat {
  /** The teammate who has the thread. Empty when the thread never gets a seat before it ends. */
  readonly agentId: string;
  readonly extra?: ExtraTeammate;
  /** When the thread actually sits down: its start, or later when it had to wait. `Infinity` if it never does. */
  readonly from: number;
  /** When the thread started waiting for a teammate or a hire slot, only when it had to wait. */
  readonly waitedSince?: number;
  /** The role it waits for, only when it had to wait. */
  readonly skill?: string;
}

/** How many extras the office hires at once unless the owner says otherwise. */
export const DEFAULT_MAX_EXTRAS = 4;

export interface SeatingOptions {
  /** The most extras held at one moment; past it work waits in a queue. Zero never hires. */
  readonly maxExtras?: number;
}

const SKINS = ["#f1c9a5", "#c68b5e", "#8d5a3b", "#e8b48a", "#a8714a", "#f6d2b5"];
const HAIRS = ["#2a2320", "#7a4b2a", "#d8b26a", "#1e1a18", "#8a5a3a", "#5a3a28"];
const STYLES = ["short", "long", "bun", "pony", "afro"] as const;
const ACCESSORIES = ["none", "glasses", "headphones", "beanie"] as const;
const SHIRTS = ["#5d6f80", "#c4573f", "#8a62b8", "#3f7cc4", "#2e9a95", "#d08a2c", "#6a9e48", "#b84a78"];
const DESK = [
  "mug",
  "plant",
  "cactus",
  "photo",
  "frame",
  "books",
  "lamp",
  "figure",
  "palette",
  "flag",
] as const;

/** FNV-1a: a small, fixed hash, so a session id always gives the same number on every computer. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
}

/** One choice from a table, steered by a different slice of the hash for each table. */
function pick<T>(table: readonly T[], seed: number, slice: number): T {
  return table[Math.floor(seed / 7 ** slice) % table.length] as T;
}

/** An extra's look and desk, made from the session id alone. */
function extraLook(sessionId: string): Pick<ExtraTeammate, "look" | "desk"> {
  const seed = hash(sessionId);
  return {
    look: {
      skin: pick(SKINS, seed, 0),
      hair: pick(HAIRS, seed, 1),
      style: pick(STYLES, seed, 2),
      accessory: pick(ACCESSORIES, seed, 3),
      shirt: pick(SHIRTS, seed, 4),
    },
    desk: [pick(DESK, seed, 5), pick(DESK, seed, 6), pick(DESK, seed, 7)].filter(
      (item, index, all) => all.indexOf(item) === index,
    ),
  };
}

const extraName = (index: number): string => {
  const base = EXTRA_NAMES[index % EXTRA_NAMES.length] as string;
  const round = Math.floor(index / EXTRA_NAMES.length);
  return round === 0 ? base : `${base} ${String(round + 1)}`;
};

const extraId = (name: string): string => `${EXTRA_PREFIX}${name.toLowerCase().replaceAll(" ", "-")}`;

/**
 * Seats every thread. Threads are taken in the order they are ready (they start, or stop waiting); ties go by
 * session id, then key. Each takes, among the teammates not held by an earlier thread still running:
 * 1. the free teammate whose role it named (a thread with no role uses the unknown-work list, a holding place);
 * 2. otherwise a hire: an extra with the same role, while fewer than `maxExtras` extras are held, in total, for
 *    every project and role;
 * 3. otherwise it waits, first come first served, until a teammate with that role or any extra lets go.
 * Never a teammate whose role does not fit just because they are free. Nothing here looks at the project.
 */
export function seatThreads(
  inputs: readonly SeatingInput[],
  options: SeatingOptions = {},
): Map<string, Seat> {
  const maxExtras = options.maxExtras ?? DEFAULT_MAX_EXTRAS;
  interface Pending {
    readonly input: SeatingInput;
    readonly ready: number;
  }
  const byOrder = (a: Pending, b: Pending) =>
    a.ready - b.ready ||
    a.input.start - b.input.start ||
    a.input.sessionId.localeCompare(b.input.sessionId) ||
    a.input.key.localeCompare(b.input.key);
  const pending: Pending[] = inputs.map((input) => ({ input, ready: input.start }));
  const seats = new Map<string, Seat>();
  let holding: { readonly agentId: string; readonly end: number }[] = [];

  while (pending.length > 0) {
    pending.sort(byOrder);
    const { input, ready } = pending.shift() as Pending;
    // An earlier thread that has ended by now no longer holds anyone, now or for any later thread.
    holding = holding.filter((held) => held.end > ready);
    const taken = new Set(holding.map((held) => held.agentId));
    const named = input.skill !== undefined && input.pool.includes(input.skill);
    const candidates = named ? [input.skill] : input.unknown;
    const skill = candidates[0] ?? "";
    const waited = ready > input.start ? { waitedSince: input.start, skill } : {};
    const free = candidates.find((id) => !taken.has(id));
    const hired = holding.filter((held) => held.agentId.startsWith(EXTRA_PREFIX)).length;

    let seat: Seat | undefined;
    if (free !== undefined) {
      seat = { agentId: free, from: ready, ...waited };
    } else if (hired < maxExtras) {
      let index = 0;
      while (taken.has(extraId(extraName(index)))) index += 1;
      const name = extraName(index);
      seat = {
        agentId: extraId(name),
        from: ready,
        ...waited,
        extra: {
          name,
          ...extraLook(input.sessionId),
          ...(input.memberKind !== undefined ? { kind: input.memberKind } : {}),
          skill,
        },
      };
    }
    if (seat !== undefined) {
      seats.set(input.key, seat);
      holding.push({ agentId: seat.agentId, end: input.end });
      continue;
    }
    // Nobody with the role is free and no hire slot is open: wait for the first of them to let go.
    const letsGo = holding
      .filter((held) => candidates.includes(held.agentId) || held.agentId.startsWith(EXTRA_PREFIX))
      .map((held) => held.end);
    const until = letsGo.length > 0 ? Math.min(...letsGo) : Number.POSITIVE_INFINITY;
    if (until >= input.end) {
      seats.set(input.key, { agentId: "", from: Number.POSITIVE_INFINITY, waitedSince: input.start, skill });
    } else {
      pending.push({ input, ready: until });
    }
  }
  return seats;
}
