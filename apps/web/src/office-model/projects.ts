import { doingNow } from "./doing-now.ts";
import {
  projectLabel,
  shownUnder,
  STATUS,
  type AgentView,
  type HeardProject,
  type ProjectAliases,
  type ProjectNames,
} from "@parks-and-recs/core";

export interface ProjectView {
  /** What the card shows: the name you gave the project, else the office's ("Other work" for work with no name). */
  readonly name: string;
  /** The office's own name for the project, which is what renaming it is keyed by. */
  readonly key: string;
  /** Projects the owner chose to show under this one ("Show under"), so the card can say so and offer Undo. */
  readonly alsoShown?: readonly string[];
  /** How many agents in this project are waiting for your OK. */
  readonly waiting: number;
  /** Agents working or waiting in this project right now, with what they are doing. */
  readonly agents: readonly { readonly agentId: string; readonly doing: string }[];
  /** When the office last heard from this project (its newest note), when the office says. */
  readonly lastNoteAt?: number;
}

const isActive = (agent: AgentView) => {
  const group = STATUS[agent.state].group;
  return group === "working" || group === "needs-you";
};

/**
 * Every project the office has heard of, with who is in it right now. `heard` is the office's own list (every
 * project with a note in the last 30 days, with its newest note); a project someone is working in always shows,
 * even if that list lags a moment. Left out (an older office), every project from the agents' rows shows, as before.
 * Projects with asks waiting come first, then the busiest, then the newest work, then by name, so the order is stable.
 */
export function projectsView(
  team: readonly (AgentView & { readonly projectKey?: string })[],
  heard?: readonly HeardProject[],
  given: ProjectNames = {},
  aliases: ProjectAliases = {},
): ProjectView[] {
  const byName = new Map<string, AgentView[]>();
  for (const agent of team) {
    // A row from the store carries the office's own name beside the one shown; a bare agent has only its own.
    const own = agent.projectKey ?? agent.project;
    if (own === undefined) continue;
    const key = shownUnder(own, aliases);
    byName.set(key, [...(byName.get(key) ?? []), agent]);
  }
  // Two projects shown as one keep the newest note of the two.
  const lastNoteOf = new Map<string, number | undefined>();
  for (const project of heard ?? []) {
    const key = shownUnder(project.name, aliases);
    const before = lastNoteOf.get(key);
    lastNoteOf.set(key, Math.max(before ?? 0, project.lastNoteAt) || undefined);
  }
  const names = new Set<string>(lastNoteOf.keys());
  for (const [name, agents] of byName) {
    if (heard === undefined || agents.some(isActive)) names.add(name);
  }

  const projects = [...names].map((name): ProjectView => {
    const agents = byName.get(name) ?? [];
    const lastNoteAt = lastNoteOf.get(name);
    const also = Object.keys(aliases).filter((own) => own !== name && shownUnder(own, aliases) === name);
    return {
      name: projectLabel(name, given),
      key: name,
      ...(also.length > 0 ? { alsoShown: also.sort() } : {}),
      waiting: agents.filter((a) => STATUS[a.state].group === "needs-you").length,
      agents: agents.filter(isActive).map((a) => ({ agentId: a.agentId, doing: doingNow(a) })),
      ...(lastNoteAt !== undefined ? { lastNoteAt } : {}),
    };
  });
  return projects.sort(
    (a, b) =>
      b.waiting - a.waiting ||
      b.agents.length - a.agents.length ||
      (b.lastNoteAt ?? 0) - (a.lastNoteAt ?? 0) ||
      a.name.localeCompare(b.name) ||
      a.key.localeCompare(b.key),
  );
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Last work 2 h ago": when work in a project last happened, for a project nobody is in right now. */
export function lastWorkWords(at: number, now: number): string {
  const elapsed = Math.max(0, now - at);
  if (elapsed < MINUTE) return "Last work just now";
  if (elapsed < HOUR) return `Last work ${String(Math.floor(elapsed / MINUTE))} min ago`;
  if (elapsed < DAY) return `Last work ${String(Math.floor(elapsed / HOUR))} h ago`;
  return `Last work ${String(Math.floor(elapsed / DAY))} d ago`;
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
