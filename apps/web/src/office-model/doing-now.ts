import { STATUS, type AgentView } from "./status.ts";
import { toolWords } from "./tool-words.ts";

/** Waiting for you gets a direct ask instead of the status word. */
const WAITING_WORDS = "Needs your OK";

/**
 * What an agent is doing, in plain words: its own status line, else a phrase for its tool, else its status.
 * Only the tool's name is ever used, never its input, so prompts, commands and code cannot leak in here.
 */
export function doingNow(agent: AgentView): string {
  if (agent.statusLine !== undefined) return agent.statusLine;
  if (agent.state === "calling_tool" && agent.tool !== undefined) {
    return toolWords(agent.tool);
  }
  if (agent.state === "blocked") return WAITING_WORDS;
  return STATUS[agent.state].word;
}
