import type { EventType } from "../events/index.ts";

/**
 * Display priority, highest first. One ordered list is the single source of truth:
 * the engine uses it to pick an agent's displayed state, and a UI can reuse it to sort.
 */
export const WORK_STATE_PRIORITY = [
  "blocked",
  "calling_tool",
  "thinking",
  "handoff",
  "replied",
  "done",
  "idle",
  "clocked_out",
] as const;

export type WorkState = (typeof WORK_STATE_PRIORITY)[number];

/**
 * Where each event moves a session. A lookup table instead of if/else (Open/Closed):
 * a new event type means one new row, and TypeScript fails the build if a type is missing.
 */
export const TRANSITIONS: Readonly<Record<EventType, WorkState>> = {
  session_started: "idle",
  prompt_received: "thinking",
  tool_started: "calling_tool",
  tool_finished: "thinking",
  needs_attention: "blocked",
  approval_requested: "blocked",
  subagent_started: "handoff",
  subagent_finished: "thinking",
  // A turn ended with an answer for you; the session goes on (For you). Not "done": that is the session ending.
  reply_ready: "replied",
  session_finished: "done",
  scheduled_run_started: "thinking",
  scheduled_run_finished: "clocked_out",
};

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/**
 * How long a state may stay quiet before it falls back to idle. States not listed
 * (blocked, idle, clocked_out) never change because of time alone. Tune values here only.
 */
export const QUIET_PERIODS_MS: Readonly<Partial<Record<WorkState, number>>> = {
  thinking: 5 * MINUTE,
  handoff: 5 * MINUTE,
  calling_tool: 30 * MINUTE,
  done: 60 * SECOND,
  // A reply waits for you through a working day; after that it is old news.
  replied: 8 * HOUR,
};

/**
 * Cloud sessions get a shorter wait for a tool (cloud-status-in-real-time): the cloud can pause a thread before its
 * last note is sent, so a tool that has been silent for 10 minutes is far more likely gone than still running.
 * Anything not listed here uses `QUIET_PERIODS_MS`. A cloud thread's next note brings it back at once.
 */
export const CLOUD_QUIET_PERIODS_MS: Readonly<Partial<Record<WorkState, number>>> = {
  ...QUIET_PERIODS_MS,
  calling_tool: 10 * MINUTE,
};

/**
 * free-seat-when-turn-ends: how soon a cloud thread that only gave a plain report lets go of its teammate. Long
 * enough for a quick follow-up or a late end note, short enough that a row in line hardly notices.
 */
export const REPLY_GRACE_MS = 2 * MINUTE;

/**
 * How long a thread on the owner's own computer may wait for an answer (a question, an approval, a permission
 * prompt) before its seat is let go. The Archive moves a quiet row away after the same time, and derives its own
 * period from this one so the row and its seat go together.
 */
export const WAIT_FOR_OWNER_MS = 4 * HOUR;

/**
 * How long a row that only has an answer, or is quiet, with no pull request, may go without news before the Archive
 * moves it away (clear-stale-rows). A row that asks the owner something keeps `WAIT_FOR_OWNER_MS`. Reuses
 * `REPLY_GRACE_MS` so finished threads leave the Threads panel and free their desk together (all tools).
 */
export const STALE_ANSWER_MS = REPLY_GRACE_MS;

/** The states that mean a turn or a session ended. */
const ENDED: ReadonlySet<WorkState> = new Set(["replied", "done"]);
/** Notes from the middle of a turn: they never undo an end that carries the very same moment. */
const MIDDLE: ReadonlySet<EventType> = new Set(["tool_started", "tool_finished", "subagent_finished"]);

/**
 * True when a note must not replace what a session shows: it is from the middle of a turn, but the session already
 * ended at that very moment. Notes sent together at the end of a turn can reach the office in either order.
 */
export function isOvertakenByEnd(
  shown: WorkState,
  shownAt: number,
  event: EventType,
  eventAt: number,
): boolean {
  return ENDED.has(shown) && shownAt === eventAt && MIDDLE.has(event);
}
