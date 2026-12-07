import type { EventSource, EventType } from "@parks-and-recs/core";
import { DEFAULT_AGENT } from "./default-agent.ts";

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

/**
 * One agent tool's hooks, as the reporter needs them (Open/Closed: a new tool is one more table, not new branches in
 * the reporter). Claude Code's table is below; Codex's is in `codex-mapping.ts`.
 */
export interface HookTable {
  /** The roster character for the tool's sessions, and for its helpers that are not on the roster. */
  readonly agent: string;
  /** The sender the office knows this tool by. */
  readonly source: EventSource;
  /** Which note each of the tool's hooks becomes; any other hook sends nothing. */
  readonly events: Readonly<Record<string, EventType>>;
  /** Hooks about a helper starting or stopping. */
  readonly handoffs: ReadonlySet<string>;
  /** Whether a helper's type may name a roster character. Only Claude Code's helpers are on the roster. */
  readonly rosterHelpers: boolean;
  /** Whether the opt-in topic (first words of the prompt) may be sent at all. */
  readonly topics: boolean;
}

export const CLAUDE_CODE: HookTable = {
  agent: DEFAULT_AGENT,
  source: "claude_code_hook",
  events: HOOK_TO_EVENT,
  handoffs: HANDOFF_HOOKS,
  rosterHelpers: true,
  topics: true,
};
