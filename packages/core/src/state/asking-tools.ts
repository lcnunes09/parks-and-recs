/**
 * The tools an agent uses to ask the owner something (show-questions-in-needs-you).
 * One table (Open/Closed): adding a tool is one line, and the engine never names a tool.
 * Exact match only, so a look-alike name never counts.
 */
export const ASKING_TOOLS: ReadonlySet<string> = new Set([
  "AskUserQuestion",
  "ask_question",
  "mcp__hearthbot__request_decision",
]);

export function isAskingTool(tool: string | undefined): boolean {
  return tool !== undefined && ASKING_TOOLS.has(tool);
}
