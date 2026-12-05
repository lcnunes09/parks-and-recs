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
