import type { ModelChoice, Shift } from "../state/index.ts";
import { outsideToolOf } from "../team/outside-tools.ts";
import { verdict, type ModelApproval } from "./model-policy.ts";

/** What the alert needs to know about one roster agent. */
export interface AlertTeamMember {
  readonly agentId: string;
  /** The roster kind; an outside tool's agent (such as the Codex teammate) is not judged by the house rule. */
  readonly kind?: string;
  readonly model?: ModelChoice;
  readonly shifts?: readonly Shift[];
}

/**
 * Something that breaks the house rule. `where` says where the model is set, so the office can tell the owner
 * where to change it: in a running session, in the roster for the agent, or in one of its shifts.
 */
export type ModelAlert =
  | { readonly agentId: string; readonly model: string; readonly where: "session" | "roster" }
  | { readonly agentId: string; readonly model: string; readonly where: "shift"; readonly shift: string };

export interface ModelAlertInput {
  readonly team: readonly AlertTeamMember[];
  /** What each agent's deciding session reported, including helpers and cloud work not on the roster. */
  readonly agents: readonly { readonly agentId: string; readonly model?: string | undefined }[];
  readonly approvals: readonly ModelApproval[];
}

/**
 * Every place a model the owner did not approve is set or running. Worked out fresh each time from what the
 * office already knows, never stored: when the next session reports Sonnet 5.5, its alert is simply gone.
 */
export function modelAlerts({ team, agents, approvals }: ModelAlertInput): ModelAlert[] {
  // The house rule is for the Claude team: an outside tool's agent runs on that tool's own models.
  const outside = new Set(team.filter((m) => outsideToolOf(m.kind) !== undefined).map((m) => m.agentId));
  const breaks = (agentId: string, model: string): boolean =>
    !outside.has(agentId) && !verdict(agentId, model, approvals).ok;
  const alerts: ModelAlert[] = [];
  for (const member of team) {
    if (member.model !== undefined && breaks(member.agentId, member.model.id)) {
      alerts.push({ agentId: member.agentId, model: member.model.id, where: "roster" });
    }
    for (const shift of member.shifts ?? []) {
      if (breaks(member.agentId, shift.model.id)) {
        alerts.push({ agentId: member.agentId, model: shift.model.id, where: "shift", shift: shift.name });
      }
    }
  }
  for (const agent of agents) {
    if (agent.model !== undefined && breaks(agent.agentId, agent.model)) {
      alerts.push({ agentId: agent.agentId, model: agent.model, where: "session" });
    }
  }
  return alerts;
}
