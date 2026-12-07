/**
 * Roster kinds for agents that work through another tool than Claude Code, with the tool's name in words
 * (add-codex-agent). One row per tool (Open/Closed): Gemini CLI would be one more row. An outside tool reports
 * its own model, so the roster gives these agents none, and the Claude team's model rule does not judge them.
 */
const OUTSIDE_TOOLS: ReadonlyMap<string, string> = new Map([["codex-session", "OpenAI Codex"]]);

/** The outside tool an agent of this kind works through, such as "OpenAI Codex", or undefined for Claude Code. */
export function outsideToolOf(kind: string | undefined): string | undefined {
  return kind === undefined ? undefined : OUTSIDE_TOOLS.get(kind);
}
