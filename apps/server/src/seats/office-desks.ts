import type { AgentDisplayState, SeatKind, SeatPerson, TeamMember } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { DeskPlanner } from "./desk-planner.ts";

/** What windows read: every person's desk id and the places that stand, in the order they were built. */
export interface DesksView {
  readonly desks: Readonly<Record<string, string>>;
  readonly built: readonly string[];
}

/** A role as a place name: lower case letters, digits and dashes (a street is named after it). */
const placeName = (role: string): string =>
  role
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "generalist";

/**
 * Everybody who needs a desk: the team file's agents (regulars), the hired agents, and the extras that exist only
 * as an `extra` on an agent's display state. Pure, so the rules are tested without a database.
 */
export function peopleOf(
  team: readonly TeamMember[],
  fileIds: ReadonlySet<string>,
  agents: readonly AgentDisplayState[],
): SeatPerson[] {
  const byId = new Map(agents.map((agent) => [agent.agentId, agent]));
  const person = (id: string, role: string, kind: SeatKind): SeatPerson => {
    const state = byId.get(id);
    return {
      id,
      role: placeName(role),
      kind,
      needsYou: state?.state === "blocked",
      lastActive: state?.lastHeardAt ?? state?.since ?? 0,
    };
  };
  const onTeam = new Set(team.map((member) => member.agentId));
  return [
    ...team.map((member) =>
      fileIds.has(member.agentId)
        ? person(member.agentId, member.agentId, "regular")
        : person(member.agentId, member.role ?? "generalist", "hire"),
    ),
    ...agents
      .filter((agent) => agent.extra !== undefined && !onTeam.has(agent.agentId))
      .map((agent) =>
        person(agent.agentId, agent.extra?.kind ?? agent.extra?.skill ?? "generalist", "extra"),
      ),
  ];
}

export interface OfficeDesksDeps {
  readonly planner: DeskPlanner;
  readonly bus: EventBus<OfficeMessage>;
  /** The team list as it is now (changed in place by hires). */
  readonly team: () => readonly TeamMember[];
  /** The ids of the team file's agents, so a hire is not mistaken for a regular. */
  readonly fileIds: () => ReadonlySet<string>;
}

/**
 * The one place that plans desks for the whole office: every refresh plans everybody in one pass, remembers the
 * answer, and tells windows when a desk or the built list changed.
 */
export class OfficeDesks {
  private readonly deps: OfficeDesksDeps;
  private current: DesksView = { desks: {}, built: [] };
  private told = "";

  constructor(deps: OfficeDesksDeps) {
    this.deps = deps;
  }

  refresh(agents: readonly AgentDisplayState[]): void {
    const people = peopleOf(this.deps.team(), this.deps.fileIds(), agents);
    const plan = this.deps.planner.plan(people);
    this.current = {
      desks: Object.fromEntries([...plan.desks].sort(([a], [b]) => (a < b ? -1 : 1))),
      built: plan.built,
    };
    const key = JSON.stringify(this.current);
    if (key === this.told) return;
    this.told = key;
    this.deps.bus.publish({ kind: "desks_changed", ...this.current });
  }

  view(): DesksView {
    return this.current;
  }
}
