import type { EventType } from "@parks-and-recs/core";
import type { HookTable } from "./hook-mapping.ts";

/**
 * Which activity note each OpenAI Codex hook becomes (add-codex-agent). Codex's hook names match Claude Code's for
 * these moments; checked against the Codex hooks reference on 2026-12-06 (developers.openai.com/codex/hooks).
 * Codex has no Notification hook, and its other hooks (PreCompact, PreModelRequest...) are not shown in the office.
 */
export const CODEX_HOOK_TO_EVENT = {
  SessionStart: "session_started",
  UserPromptSubmit: "prompt_received",
  PreToolUse: "tool_started",
  PostToolUse: "tool_finished",
  PermissionRequest: "approval_requested",
  SubagentStart: "subagent_started",
  SubagentStop: "subagent_finished",
  Stop: "reply_ready",
  SessionEnd: "session_finished",
} as const satisfies Record<string, EventType>;

export const CODEX_HOOK_NAMES = Object.keys(CODEX_HOOK_TO_EVENT);

/** The roster character that shows your Codex sessions (working name Remy). */
export const CODEX_AGENT = "codex";

/**
 * Codex's hooks for the reporter. Its helpers are Codex profiles, never roster characters, so their work shows on
 * the Codex teammate. Its prompt is never read, so no topic is ever sent.
 */
export const CODEX: HookTable = {
  agent: CODEX_AGENT,
  source: "codex_hook",
  events: CODEX_HOOK_TO_EVENT,
  handoffs: new Set(["SubagentStart", "SubagentStop"]),
  rosterHelpers: false,
  topics: false,
};
