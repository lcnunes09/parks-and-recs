import { EXTRA_NAMES, EXTRA_PREFIX, extraDesk, extraIdFor, extraLookFor } from "./extra-identity.ts";
import type { AgentLook } from "./ports.ts";

/**
 * Which teammate takes a new thread (one-teammate-per-thread). Pure: the answer depends only on the sessions'
 * start, end and kind, never on the order notes arrived in or on a clock, so every office and every replay of the
 * same notes seats the same people ("same history, same picture").
 */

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

export interface SeatingOptions {
  /** The most extras held at one moment, only when the owner sets one: absent means no limit. Zero never hires. */
  readonly maxExtras?: number;
  /** Names already used by regular teammates and hires. An extra never takes one (capitals do not matter). */
  readonly reservedNames?: readonly string[];
}

/** The spare name at a position: the list in order, then numbered ("Nova 2") once every name is in use. */
const extraName = (index: number): string => {
  const base = EXTRA_NAMES[index % EXTRA_NAMES.length] as string;
  const round = Math.floor(index / EXTRA_NAMES.length);
  return round === 0 ? base : `${base} ${String(round + 1)}`;
};

/**
 * Seats every thread. Threads are taken in the order they are ready (they start, or stop waiting); ties go by
 * session id, then key. Each takes, among the teammates not held by an earlier thread still running:
 * 1. the free teammate whose role it named (a thread with no role uses the unknown-work list, a holding place);
 * 2. otherwise a hire: an extra with the same role (always, unless the owner set `maxExtras`, which counts the
 *    extras of each role separately);
 * 3. otherwise it waits, first come first served, until a teammate with that role or any extra lets go.
 * Never a teammate whose role does not fit just because they are free. Nothing here looks at the project.
 */
export function seatThreads(
  inputs: readonly SeatingInput[],
  options: SeatingOptions = {},
): Map<string, Seat> {
  const maxExtras = options.maxExtras ?? Number.POSITIVE_INFINITY;
  const reserved = new Set((options.reservedNames ?? []).map((name) => name.trim().toLowerCase()));
  const isReserved = (name: string) => reserved.has(name.toLowerCase());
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
  let holding: { readonly agentId: string; readonly end: number; readonly skill: string }[] = [];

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
    const hired = holding.filter(
      (held) => held.agentId.startsWith(EXTRA_PREFIX) && held.skill === skill,
    ).length;

    let seat: Seat | undefined;
    if (free !== undefined) {
      seat = { agentId: free, from: ready, ...waited };
    } else if (hired < maxExtras) {
      let index = 0;
      while (taken.has(extraIdFor(extraName(index))) || isReserved(extraName(index))) index += 1;
      const name = extraName(index);
      seat = {
        agentId: extraIdFor(name),
        from: ready,
        ...waited,
        extra: {
          name,
          look: extraLookFor(extraIdFor(name)),
          desk: extraDesk(extraIdFor(name)),
          ...(input.memberKind !== undefined ? { kind: input.memberKind } : {}),
          skill,
        },
      };
    }
    if (seat !== undefined) {
      seats.set(input.key, seat);
      holding.push({ agentId: seat.agentId, end: input.end, skill });
      continue;
    }
    // Nobody with the role is free and no hire slot is open: wait for the first of them to let go.
    const letsGo = holding
      .filter(
        (held) =>
          candidates.includes(held.agentId) ||
          (held.agentId.startsWith(EXTRA_PREFIX) && held.skill === skill),
      )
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
