import { doingNow } from "./doing-now.ts";
import { STATUS, type AgentView } from "@parks-and-recs/core";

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

/** Soft colours for project chips and cards, as in the prototype. A new colour is one new entry. */
export const PROJECT_COLOURS = [
  "#9fd6a5",
  "#a9c8f0",
  "#f3d98b",
  "#f2b8a2",
  "#c9b8ef",
  "#9fd9d0",
  "#f0b8d4",
] as const;

/** The same project always gets the same colour, on every computer (a simple sum of its letters). */
export function projectColour(name: string): string {
  let sum = 0;
  for (const char of name) sum = (sum * 31 + char.charCodeAt(0)) >>> 0;
  // The list is never empty, so the index is always in range.
  return PROJECT_COLOURS[sum % PROJECT_COLOURS.length] as string;
}
