import type { AgentDisplayState, SeatedMember } from "@parks-and-recs/core";
import type { BudgetReport } from "../budget/report.ts";

/** What a dashboard widget may see: ids, states, names and counts. Nothing a note's text could carry. */
export interface DashboardView {
  readonly type: "snapshot";
  readonly agents: readonly { readonly agentId: string; readonly state: string; readonly project?: string }[];
  readonly team: readonly { readonly agentId: string; readonly name?: string }[];
  readonly questionCount: number;
  readonly budget?: { readonly today: BudgetReport["today"] };
}

export interface DashboardFacts {
  readonly agents: readonly AgentDisplayState[];
  readonly team: readonly Pick<SeatedMember, "agentId" | "name">[];
  readonly questionCount: number;
  readonly budget?: BudgetReport;
}

/**
 * Builds the dashboard summary by naming every field it copies (an allow-list). A new private field added to an
 * agent's state later (a topic, a model, a computer name...) therefore never reaches a widget by accident.
 */
export function dashboardView({ agents, team, questionCount, budget }: DashboardFacts): DashboardView {
  return {
    type: "snapshot",
    agents: agents.map(({ agentId, state, project }) => ({
      agentId,
      state,
      ...(project !== undefined ? { project } : {}),
    })),
    team: team.map(({ agentId, name }) => ({ agentId, ...(name !== undefined ? { name } : {}) })),
    questionCount,
    // Only today's numbers: never thoughts, per-agent spending or the Agent of the Week.
    ...(budget?.on === true ? { budget: { today: budget.today } } : {}),
  };
}
