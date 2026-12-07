import type { AgentDisplayState } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { OFF, type BudgetReport } from "../budget/report.ts";
import { dashboardView } from "./dashboard-view.ts";

// An agent whose latest note carried every private fact the office knows about.
const busyAgent = {
  agentId: "builder",
  state: "calling_tool",
  project: "parks-and-recs",
  tool: "Bash",
  since: 1,
  statusLine: "fixing the login bug",
  sessionSince: 1,
  model: "claude-sonnet-5-5",
  runsIn: "cloud",
  sessionName: "secret plan",
  topic: "customer contract",
  device: "Home-PC",
  cloudEnv: "Default",
  startedFrom: "remote_projects",
} as unknown as AgentDisplayState;

const budgetOn: BudgetReport = {
  on: true,
  today: { fun: 1, funTotal: 2, growth: 3, growthTotal: 4, bonus: 5, bonusTotal: 6, month: 7 },
  days: [],
  agents: [{ agentId: "builder", fun: 1, bonus: 0 }],
  star: "builder",
  thoughts: [{ agentId: "builder", text: "a private thought" }],
};

// A teammate carries more than its name (role, desk...); only the id and name may pass.
const sam = { agentId: "builder", name: "Sam", role: "Builder", desk: 0 };

describe("dashboardView", () => {
  it("copies only each agent's id, state and project, and each teammate's id and name", () => {
    const view = dashboardView({
      agents: [busyAgent, { agentId: "reviewer", state: "idle" }],
      team: [sam],
      questionCount: 2,
    });
    expect(view).toEqual({
      type: "snapshot",
      agents: [
        { agentId: "builder", state: "calling_tool", project: "parks-and-recs" },
        { agentId: "reviewer", state: "idle" },
      ],
      team: [{ agentId: "builder", name: "Sam" }],
      questionCount: 2,
    });
    for (const secret of [
      "Bash",
      "fixing",
      "sonnet",
      "secret plan",
      "customer",
      "Home-PC",
      "Default",
      "remote_",
    ]) {
      expect(JSON.stringify(view)).not.toContain(secret);
    }
  });

  it("adds only today's token numbers, and only when the fun budget is on", () => {
    const on = dashboardView({ agents: [], team: [], questionCount: 0, budget: budgetOn });
    expect(on.budget).toEqual({ today: budgetOn.today });
    expect(JSON.stringify(on)).not.toContain("private thought");
    expect(JSON.stringify(on)).not.toContain("star");

    expect(dashboardView({ agents: [], team: [], questionCount: 0, budget: OFF })).not.toHaveProperty(
      "budget",
    );
  });
});
