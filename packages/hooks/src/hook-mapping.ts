import type { EventType } from "@parks-and-recs/core";

/**
 * Which activity note each Claude Code hook becomes. One table (Open/Closed): if Claude Code renames
 * a hook, this is the only line to change. Names checked against the hooks reference on 2026-12-04.
 */
export const HOOK_TO_EVENT = {
  SessionStart: "session_started",
  UserPromptSubmit: "prompt_received",
  PreToolUse: "tool_started",
  PostToolUse: "tool_finished",
  Notification: "needs_attention",
  PermissionRequest: "approval_requested",
  SubagentStart: "subagent_started",
  SubagentStop: "subagent_finished",
  // The end of a turn: an answer is waiting for you, and the session goes on (For you).
  Stop: "reply_ready",
  SessionEnd: "session_finished",
} as const satisfies Record<string, EventType>;

export type HookName = keyof typeof HOOK_TO_EVENT;

export const HOOK_NAMES = Object.keys(HOOK_TO_EVENT) as HookName[];

export function isHookName(name: string): name is HookName {
  return Object.hasOwn(HOOK_TO_EVENT, name);
}

/** Hooks about a helper starting or stopping: the hand-off shows on the character who handed off. */
export const HANDOFF_HOOKS: ReadonlySet<HookName> = new Set(["SubagentStart", "SubagentStop"]);
