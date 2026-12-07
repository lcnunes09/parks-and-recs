import { STATUS, type AgentView } from "@parks-and-recs/core";
import { toolWords } from "@parks-and-recs/core";

/** Waiting for you gets a direct ask instead of the status word, and a reply says what it means for you. */
const WAITING_WORDS = "Needs your OK";
const REPLIED_WORDS = "Has an answer for you";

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
  if (agent.state === "replied") return REPLIED_WORDS;
  // While working, say what on: the topic you chose to share, else the session's name (For you).
  if (STATUS[agent.state].group === "working") {
    if (agent.topic !== undefined) return agent.topic;
    if (agent.sessionName !== undefined) return `${STATUS[agent.state].word} · ${agent.sessionName}`;
  }
  return STATUS[agent.state].word;
}

/**
 * What an agent's speech bubble says while it works: only for the agent you picked and for one who needs you.
 * Every other working agent keeps its tag, which already says what it does, so a busy room stays readable.
 */
export function workBubble(agent: AgentView, picked: boolean): string | undefined {
  return picked || agent.state === "blocked" ? doingNow(agent) : undefined;
}
