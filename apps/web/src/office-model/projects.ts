import { doingNow } from "./doing-now.ts";
import { STATUS, type AgentView } from "./status.ts";

export interface ProjectView {
  readonly name: string;
  /** How many agents in this project are waiting for your OK. */
  readonly waiting: number;
  /** Agents working or waiting in this project right now, with what they are doing. */
  readonly agents: readonly { readonly agentId: string; readonly doing: string }[];
}

const isActive = (agent: AgentView) => {
  const group = STATUS[agent.state].group;
  return group === "working" || group === "needs-you";
};

/**
 * Every project the office has heard of (from each agent's latest session), with who is in it right now.
 * Projects with asks waiting come first, then the busiest, then by name, so the order is stable.
 */
export function projectsView(team: readonly AgentView[]): ProjectView[] {
  const byName = new Map<string, AgentView[]>();
  for (const agent of team) {
    if (agent.project === undefined) continue;
    byName.set(agent.project, [...(byName.get(agent.project) ?? []), agent]);
  }

  const projects = [...byName].map(([name, agents]) => ({
    name,
    waiting: agents.filter((a) => STATUS[a.state].group === "needs-you").length,
    agents: agents.filter(isActive).map((a) => ({ agentId: a.agentId, doing: doingNow(a) })),
  }));
  return projects.sort(
    (a, b) => b.waiting - a.waiting || b.agents.length - a.agents.length || a.name.localeCompare(b.name),
  );
}

export interface Ask {
  readonly agentId: string;
  readonly project?: string;
  readonly since?: number;
}

/** Everyone waiting for your OK, longest wait first. Read-only: answering happens in Claude Code. */
export function needsYou(team: readonly AgentView[]): Ask[] {
  return team
    .filter((agent) => STATUS[agent.state].group === "needs-you")
    .sort((a, b) => (a.since ?? Number.MAX_SAFE_INTEGER) - (b.since ?? Number.MAX_SAFE_INTEGER))
    .map((agent) => ({
      agentId: agent.agentId,
      ...(agent.project !== undefined ? { project: agent.project } : {}),
      ...(agent.since !== undefined ? { since: agent.since } : {}),
    }));
}
