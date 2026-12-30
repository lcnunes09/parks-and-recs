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
  "reply_ready",
  "session_finished",
  "scheduled_run_started",
  "scheduled_run_finished",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/**
 * Where a note may come from. New sources are added only by a new OpenSpec change: `codex_hook` (OpenAI Codex on
 * your computer) came with add-codex-agent; `antigravity_hook` came with add-antigravity-agent.
 */
export const EVENT_SOURCES = [
  "claude_code_hook",
  "codex_hook",
  "antigravity_hook",
  "scheduled_task",
] as const;

export type EventSource = (typeof EVENT_SOURCES)[number];

/**
 * Claude Code's permission modes, as the hook input's `permission_mode` field sends them. Checked against the
 * hooks reference on 2026-12-04 (https://code.claude.com/docs/en/hooks, "Common input fields"); the mode
 * labelled Manual arrives as "default". A mode not on this list is dropped, never shown wrongly.
 */
export const PERMISSION_MODES = [
  "default",
  "plan",
  "acceptEdits",
  "auto",
  "dontAsk",
  "bypassPermissions",
] as const;

export type PermissionMode = (typeof PERMISSION_MODES)[number];

/** The notes that may carry token totals: the end of a turn, a helper's finish and a session's end. */
export const USAGE_TYPES: ReadonlySet<EventType> = new Set([
  "reply_ready",
  "subagent_finished",
  "session_finished",
]);

/** The notes that are hand-offs, the only ones that may name a helper. */
export const HANDOFF_TYPES: ReadonlySet<EventType> = new Set(["subagent_started", "subagent_finished"]);

/**
 * Where a session runs, as the reporter can tell from Claude Code's environment (see the hooks package's
 * `runs-in.ts`). Unknown places are left out, never guessed.
 */
export const RUNS_IN = ["terminal", "desktop", "editor", "cloud", "remote-control"] as const;

export type RunsIn = (typeof RUNS_IN)[number];

/**
 * The kind of work a branch name says (one-teammate-per-thread). The only thing about a branch that ever leaves a
 * session, and only when its name starts with one of these words.
 */
export const WORK_KINDS = [
  "spec",
  "docs",
  "feat",
  "fix",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "release",
] as const;

export type WorkKind = (typeof WORK_KINDS)[number];
