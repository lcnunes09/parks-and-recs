import { STATUS, type AgentView } from "./status.ts";

/** Plain words for the tools agents use most. Any other tool reads "Using <tool>". */
const TOOL_PHRASES: ReadonlyMap<string, string> = new Map([
  ["Bash", "Running a command"],
  ["Edit", "Editing a file"],
  ["Read", "Reading files"],
  ["Grep", "Searching the code"],
  ["Glob", "Searching the code"],
  ["WebSearch", "Looking things up"],
  ["WebFetch", "Looking things up"],
  ["Write", "Writing a new file"],
]);

/** Waiting for you gets a direct ask instead of the status word. */
const WAITING_WORDS = "Needs your OK";

/**
 * What an agent is doing, in plain words: its own status line, else a phrase for its tool, else its status.
 * Only the tool's name is ever used, never its input, so prompts, commands and code cannot leak in here.
 */
export function doingNow(agent: AgentView): string {
  if (agent.statusLine !== undefined) return agent.statusLine;
  if (agent.state === "calling_tool" && agent.tool !== undefined) {
    return TOOL_PHRASES.get(agent.tool) ?? `Using ${agent.tool}`;
  }
  if (agent.state === "blocked") return WAITING_WORDS;
  return STATUS[agent.state].word;
}
