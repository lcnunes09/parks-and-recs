import type { RunsIn } from "../events/index.ts";
import type { ModelChoice, Shift } from "../state/index.ts";
import { outsideToolOf } from "../team/outside-tools.ts";
import { verdict, type ModelApproval, type ModelSubject } from "./model-policy.ts";

/** What the alert needs to know about one roster agent. */
export interface AlertTeamMember {
  readonly agentId: string;
  /** The roster kind; an outside tool's agent (such as the Codex teammate) is not judged by the house rule. */
  readonly kind?: string;
  readonly model?: ModelChoice;
  readonly shifts?: readonly Shift[];
}

/** Where the model is set, so the note can say how to change it: a session on this computer, a cloud thread, a scheduled task or the roster. */
export type ModelRuns = "local" | "cloud" | "task" | "roster";

/**
 * Something that breaks the house rule. `where` says where the model is set, so the office can tell the owner
 * where to change it: in a running session, in the roster for the agent, or in one of its shifts. A session's
 * note also carries its thread and project, when the office knows them, so an approval can reach them.
 */
export type ModelAlert =
  | {
      readonly agentId: string;
      readonly model: string;
      readonly where: "session";
      readonly runs: "local" | "cloud";
      readonly sessionId?: string;
      readonly project?: string;
    }
  | { readonly agentId: string; readonly model: string; readonly where: "roster"; readonly runs: "roster" }
  | {
      readonly agentId: string;
      readonly model: string;
      readonly where: "shift";
      readonly shift: string;
      readonly runs: "task";
    };

export interface ModelAlertInput {
  readonly team: readonly AlertTeamMember[];
  /** What each agent's deciding session reported, including helpers and cloud work not on the roster. */
  readonly agents: readonly {
    readonly agentId: string;
    readonly model?: string | undefined;
    readonly sessionId?: string | undefined;
    readonly project?: string | undefined;
    readonly runsIn?: RunsIn | undefined;
    readonly outsideTool?: string | undefined;
  }[];
  readonly approvals: readonly ModelApproval[];
}

/**
 * Every place a model the owner did not approve is set or running. Worked out fresh each time from what the
 * office already knows, never stored: when the next session reports Sonnet 5.5, its alert is simply gone.
 */
export function modelAlerts({ team, agents, approvals }: ModelAlertInput): ModelAlert[] {
  // The house rule is for the Claude team: an outside tool's agent runs on that tool's own models.
  const outside = new Set(team.filter((m) => outsideToolOf(m.kind) !== undefined).map((m) => m.agentId));
  const breaks = (subject: ModelSubject, model: string): boolean =>
    !outside.has(subject.agentId) && !verdict(subject, model, approvals).ok;
  const alerts: ModelAlert[] = [];
  for (const member of team) {
    if (member.model !== undefined && breaks({ agentId: member.agentId }, member.model.id)) {
      alerts.push({ agentId: member.agentId, model: member.model.id, where: "roster", runs: "roster" });
    }
    for (const shift of member.shifts ?? []) {
      if (breaks({ agentId: member.agentId }, shift.model.id)) {
        alerts.push({
          agentId: member.agentId,
          model: shift.model.id,
          where: "shift",
          shift: shift.name,
          runs: "task",
        });
      }
    }
  }
  for (const agent of agents) {
    if (agent.outsideTool !== undefined) continue;
    const subject: ModelSubject = {
      agentId: agent.agentId,
      sessionId: agent.sessionId,
      project: agent.project,
    };
    if (agent.model !== undefined && breaks(subject, agent.model)) {
      alerts.push({
        agentId: agent.agentId,
        model: agent.model,
        where: "session",
        runs: agent.runsIn === "cloud" ? "cloud" : "local",
        ...(agent.sessionId !== undefined ? { sessionId: agent.sessionId } : {}),
        ...(agent.project !== undefined ? { project: agent.project } : {}),
      });
    }
  }
  return alerts;
}
