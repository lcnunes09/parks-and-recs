import type { EventSource } from "../events/index.ts";

/**
 * Roster kinds for agents that work through another tool than Claude Code, with the tool's name in words
 * (add-codex-agent). One row per tool (Open/Closed): Gemini CLI would be one more row. An outside tool reports
 * its own model, so the roster gives these agents none, and the Claude team's model rule does not judge them.
 */
const OUTSIDE_TOOLS: ReadonlyMap<string, string> = new Map([["codex-session", "OpenAI Codex"]]);

/**
 * Event sources that come from a tool other than Claude Code (add-antigravity-agent), so shared teammates show
 * the active session's tool badge and skip the Claude model rule while running in that tool.
 */
const OUTSIDE_SOURCES: ReadonlyMap<EventSource, string> = new Map([
  ["codex_hook", "OpenAI Codex"],
  ["antigravity_hook", "Antigravity"],
]);

/** The outside tool an agent of this kind works through, such as "OpenAI Codex", or undefined for Claude Code. */
export function outsideToolOf(kind: string | undefined): string | undefined {
  return kind === undefined ? undefined : OUTSIDE_TOOLS.get(kind);
}

/** The outside tool an event source came from, such as "Antigravity", or undefined for Claude Code / shifts. */
export function outsideToolOfSource(source: EventSource | undefined): string | undefined {
  return source === undefined ? undefined : OUTSIDE_SOURCES.get(source);
}
