import { STATUS, type AgentView } from "@parks-and-recs/core";

/**
 * One reply, as "Got it" remembers it: the agent plus when its reply came. A later reply from the same agent
 * has a different time, so it shows again (spec: "Got it ... comes back only after a new reply").
 */
export function seenKey(agent: Pick<AgentView, "agentId" | "since">): string {
  return `${agent.agentId}@${String(agent.since ?? 0)}`;
}

/** Everyone who replied and whose reply you have not marked seen, the longest waiting first. */
export function forYou<T extends AgentView>(team: readonly T[], seen: ReadonlySet<string>): T[] {
  return team
    .filter((agent) => STATUS[agent.state].group === "for-you" && !seen.has(seenKey(agent)))
    .sort((a, b) => (a.since ?? Number.MAX_SAFE_INTEGER) - (b.since ?? Number.MAX_SAFE_INTEGER));
}
