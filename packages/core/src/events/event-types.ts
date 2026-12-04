/**
 * The vocabulary of the event system. Kept as `as const` arrays so the same list
 * drives validation (Zod) and the TypeScript types: one source of truth.
 */
export const EVENT_TYPES = [
  "session_started",
  "prompt_received",
  "tool_started",
  "tool_finished",
  "needs_attention",
  "approval_requested",
  "subagent_started",
  "subagent_finished",
  "session_finished",
  "scheduled_run_started",
  "scheduled_run_finished",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/** New sources are added only by a new OpenSpec change. */
export const EVENT_SOURCES = ["claude_code_hook", "scheduled_task"] as const;

export type EventSource = (typeof EVENT_SOURCES)[number];
