import type { ThreadKind } from "../work/thread-kind.ts";
import type { AgentLook } from "./ports.ts";

/**
 * Which teammate takes a new thread (one-teammate-per-thread). Pure: the answer depends only on the sessions'
 * start, end and kind, never on the order notes arrived in or on a clock, so every office and every replay of the
 * same notes seats the same people ("same history, same picture").
 */

/** The teammate who fits each kind of work. Data, not branches (Open/Closed): a new kind is one new row. */
export const KIND_TO_TEAMMATE: ReadonlyMap<ThreadKind, string> = new Map<ThreadKind, string>([
  ["investigate", "builder"],
  ["research", "generalist"],
  ["review", "reviewer"],
  ["design", "ux-designer"],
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
  readonly kind?: ThreadKind | undefined;
  /**
   * The phases the thread has been through, when it has had more than one (seat-threads-by-role). Each phase holds
   * a teammate from its `at` until the next phase starts. Absent or empty: one phase from the start, with `kind`.
   */
  readonly phases?: readonly { readonly at: number; readonly kind?: ThreadKind | undefined }[];
  /** The regular team for this session's tool: who may take work that fits them (Claude: the build team; Codex: Codex). */
  readonly pool: readonly string[];
  /** Who takes work whose kind is unknown, in the owner's order (Claude: Sam by default; Codex: Codex). */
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
}

/** Where one phase of a thread sat, from `from` until the next phase starts. */
export interface SeatSegment {
  readonly agentId: string;
  readonly from: number;
  readonly extra?: ExtraTeammate;
}

export interface Seat {
  /** The teammate who has the thread now (its latest phase). */
  readonly agentId: string;
  readonly extra?: ExtraTeammate;
  /** The teammates who had the thread before, in order, each once, never the current one. */
  readonly before?: readonly string[];
  /** Every phase's teammate, in order (the feature board attributes each stage's work to the one who held it). */
  readonly segments: readonly SeatSegment[];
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

/** One phase of one thread, to be seated. */
interface Segment {
  readonly input: SeatingInput;
  readonly index: number;
  readonly start: number;
  /** When this phase lets go: the next phase's start, or the thread's end. */
  readonly end: number;
  readonly kind: ThreadKind | undefined;
}

/** A thread's phases as segments; a thread with no phase list is one phase from its start. */
function segmentsOf(input: SeatingInput): Segment[] {
  const phases = [...(input.phases ?? [])].sort((a, b) => a.at - b.at);
  if (phases.length === 0) return [{ input, index: 0, start: input.start, end: input.end, kind: input.kind }];
  return phases.map((phase, index) => ({
    input,
    index,
    start: index === 0 ? input.start : phase.at,
    end: phases[index + 1]?.at ?? input.end,
    kind: phase.kind,
  }));
}

/**
 * Seats every thread, phase by phase. Phases are taken in the order they start (ties by session id, key, phase);
 * each one takes, among the teammates not held by an earlier phase still running when it starts:
 * 1. the teammate whose role fits its kind, if they are in this tool's team and free;
 * 2. for a kind with no fitting teammate in the team, the first free one of the owner's unknown-work list;
 * 3. otherwise an extra teammate. Never a teammate whose role does not fit just because they are free.
 * A thread's earlier phase lets go the moment the next one starts, so a hand-over frees the earlier teammate.
 */
export function seatThreads(inputs: readonly SeatingInput[]): Map<string, Seat> {
  const ordered = inputs
    .flatMap(segmentsOf)
    .sort(
      (a, b) =>
        a.start - b.start ||
        a.input.sessionId.localeCompare(b.input.sessionId) ||
        a.input.key.localeCompare(b.input.key) ||
        a.index - b.index,
    );
  const placed = new Map<string, SeatSegment[]>();
  let holding: { readonly agentId: string; readonly end: number }[] = [];

  for (const segment of ordered) {
    const { input } = segment;
    // An earlier phase that has ended by now no longer holds anyone, now or for any later phase.
    holding = holding.filter((held) => held.end > segment.start);
    const taken = new Set(holding.map((held) => held.agentId));
    const fitting = segment.kind === undefined ? undefined : KIND_TO_TEAMMATE.get(segment.kind);

    let seat: SeatSegment;
    const known = fitting !== undefined && input.pool.includes(fitting);
    const candidates = known ? [fitting] : input.unknown;
    const free = candidates.find((id) => !taken.has(id));
    if (free !== undefined) {
      seat = { agentId: free, from: segment.start };
    } else {
      let index = 0;
      while (taken.has(extraId(extraName(index)))) index += 1;
      const name = extraName(index);
      seat = {
        agentId: extraId(name),
        from: segment.start,
        extra: {
          name,
          ...extraLook(input.sessionId),
          ...(input.memberKind !== undefined ? { kind: input.memberKind } : {}),
        },
      };
    }
    placed.set(input.key, [...(placed.get(input.key) ?? []), seat]);
    holding.push({ agentId: seat.agentId, end: segment.end });
  }

  const seats = new Map<string, Seat>();
  for (const [key, segments] of placed) {
    const current = segments[segments.length - 1] as SeatSegment;
    const before = [...new Set(segments.map((s) => s.agentId))].filter((id) => id !== current.agentId);
    seats.set(key, {
      agentId: current.agentId,
      ...(current.extra !== undefined ? { extra: current.extra } : {}),
      ...(before.length > 0 ? { before } : {}),
      segments,
    });
  }
  return seats;
}
