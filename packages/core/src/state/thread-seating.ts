import type { WorkKind } from "../events/index.ts";
import type { AgentLook } from "./ports.ts";

/**
 * Which teammate takes a new thread (one-teammate-per-thread). Pure: the answer depends only on the sessions'
 * start, end and kind, never on the order notes arrived in or on a clock, so every office and every replay of the
 * same notes seats the same people ("same history, same picture").
 */

/** The teammate who fits each kind of work. Data, not branches (Open/Closed): a new kind is one new row. */
export const KIND_TO_TEAMMATE: ReadonlyMap<WorkKind, string> = new Map<WorkKind, string>([
  ["spec", "spec-writer"],
  ["docs", "spec-writer"],
  ["feat", "builder"],
  ["fix", "builder"],
  ["refactor", "builder"],
  ["perf", "builder"],
  ["test", "qa-tester"],
  ["build", "release-keeper"],
  ["ci", "release-keeper"],
  ["chore", "release-keeper"],
  ["release", "release-keeper"],
]);

/** Spare names for extra teammates, then numbered ("Nova 2"). */
export const EXTRA_NAMES = ["Nova", "Juno", "Milo", "Ada", "Theo", "Lux", "Kai", "Bea"] as const;

/** Extra teammates' ids start like this, so they can never clash with a roster id. */
export const EXTRA_PREFIX = "extra:";

/** One session to seat. `end` is when it stops holding its teammate (its end, or 30 quiet minutes after its last note). */
export interface SeatingInput {
  /** The session's key in the engine. */
  readonly key: string;
  readonly sessionId: string;
  /** When the session's first note arrived, in milliseconds since the epoch. */
  readonly start: number;
  /** When it stops holding a teammate; `Infinity` while it waits for the owner. */
  readonly end: number;
  readonly kind?: WorkKind | undefined;
  /** The regular team for this session's tool, in the order to try them (Claude: the build team; Codex: Codex). */
  readonly pool: readonly string[];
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
}

export interface Seat {
  readonly agentId: string;
  readonly extra?: ExtraTeammate;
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
 * Seats every session. Sessions are taken in the order they started (ties by session id, then key); each one
 * takes, among the teammates not held by an earlier session that is still running when it starts:
 * 1. the teammate for its kind of work, 2. the first free teammate of its pool, 3. an extra teammate.
 */
export function seatThreads(inputs: readonly SeatingInput[]): Map<string, Seat> {
  const ordered = [...inputs].sort(
    (a, b) => a.start - b.start || a.sessionId.localeCompare(b.sessionId) || a.key.localeCompare(b.key),
  );
  const seats = new Map<string, Seat>();
  let holding: { readonly agentId: string; readonly end: number }[] = [];

  for (const session of ordered) {
    // An earlier session that has ended by now no longer holds anyone, now or for any later session.
    holding = holding.filter((held) => held.end > session.start);
    const taken = new Set(holding.map((held) => held.agentId));
    const fitting = session.kind === undefined ? undefined : KIND_TO_TEAMMATE.get(session.kind);

    let seat: Seat;
    if (fitting !== undefined && session.pool.includes(fitting) && !taken.has(fitting)) {
      seat = { agentId: fitting };
    } else {
      const free = session.pool.find((id) => !taken.has(id));
      if (free !== undefined) {
        seat = { agentId: free };
      } else {
        let index = 0;
        while (taken.has(extraId(extraName(index)))) index += 1;
        const name = extraName(index);
        seat = {
          agentId: extraId(name),
          extra: {
            name,
            ...extraLook(session.sessionId),
            ...(session.memberKind !== undefined ? { kind: session.memberKind } : {}),
          },
        };
      }
    }
    seats.set(session.key, seat);
    holding.push({ agentId: seat.agentId, end: session.end });
  }
  return seats;
}
