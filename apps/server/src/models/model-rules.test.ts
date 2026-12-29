import type { ModelApproval } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { localDate, ModelRules } from "./model-rules.ts";

const sonnet = { id: "claude-sonnet-5-5", source: "team-default" } as const;
const OPUS = "claude-opus-5-5";

interface Reported {
  agentId: string;
  model?: string;
  sessionId?: string;
  project?: string;
  runsIn?: "cloud" | "terminal";
  outsideTool?: string;
}

function setup(reported: Reported[] = [], live?: Set<string>) {
  const approvals: ModelApproval[] = [];
  const same = (a: ModelApproval, scope: string, key: string, model: string) =>
    a.scope === scope && a.key === key && a.model === model;
  const store = {
    list: () => [...approvals],
    add: (a: ModelApproval) => {
      const at = approvals.findIndex((x) => same(x, a.scope, a.key, a.model));
      if (at >= 0) approvals.splice(at, 1);
      approvals.push(a);
    },
    remove: (scope: string, key: string, model: string) => {
      const at = approvals.findIndex((x) => same(x, scope, key, model));
      if (at < 0) return false;
      approvals.splice(at, 1);
      return true;
    },
  };
  const bus = new InProcessEventBus<OfficeMessage>();
  const published: OfficeMessage[] = [];
  bus.subscribe((m) => {
    if (m.kind === "model_rules_changed") published.push(m);
  });
  const agents = [...reported];
  const rules = new ModelRules({
    store,
    team: [{ agentId: "generalist", model: sonnet }],
    agents: () => agents,
    ...(live === undefined ? {} : { liveSessions: () => live }),
    projectOf: (sessionId) => agents.find((a) => a.sessionId === sessionId)?.project,
    bus,
    today: () => "2026-12-08",
  });
  rules.start();
  return { rules, bus, published, agents, approvals };
}

describe("ModelRules", () => {
  it("shows notes for models you did not approve, and none for Sonnet", () => {
    const { rules } = setup([
      { agentId: "generalist", model: OPUS, sessionId: "s1", project: "next-game" },
      { agentId: "builder", model: "claude-sonnet-5-5" },
    ]);
    expect(rules.view()).toEqual({
      approvals: [],
      alerts: [
        {
          agentId: "generalist",
          model: OPUS,
          where: "session",
          runs: "local",
          sessionId: "s1",
          project: "next-game",
        },
      ],
      sessions: { generalist: "s1" },
    });
  });

  it("Allow for this thread: records a thread approval and clears that note", () => {
    const { rules, published } = setup([{ agentId: "generalist", model: OPUS, sessionId: "s1" }]);
    expect(rules.approveNote("generalist", OPUS, "thread")).toBe(true);
    expect(rules.view()).toEqual({
      approvals: [{ scope: "thread", key: "s1", model: OPUS, approvedOn: "2026-12-08" }],
      alerts: [],
      sessions: { generalist: "s1" },
    });
    expect(published).toHaveLength(1);
    expect(rules.isApproved({ agentId: "generalist", sessionId: "s1" }, "claude-opus-5-5[1m]")).toBe(true);
  });

  it("Allow for the project: clears every note of that project at once", () => {
    const { rules } = setup([
      { agentId: "generalist", model: OPUS, sessionId: "s1", project: "next-game" },
      { agentId: "builder", model: OPUS, sessionId: "s2", project: "next-game" },
      { agentId: "reviewer", model: OPUS, sessionId: "s3", project: "other" },
    ]);
    expect(rules.approveNote("generalist", OPUS, "project")).toBe(true);
    expect(rules.view().approvals).toEqual([
      { scope: "project", key: "next-game", model: OPUS, approvedOn: "2026-12-08" },
    ]);
    expect(rules.view().alerts.map((a) => a.agentId)).toEqual(["reviewer"]);
  });

  it("Allow for a teammate: the roster and shifts too", () => {
    const { rules } = setup([{ agentId: "generalist", model: OPUS, sessionId: "s1" }]);
    expect(rules.approveNote("generalist", OPUS, "agent")).toBe(true);
    expect(rules.view().approvals[0]).toMatchObject({ scope: "agent", key: "generalist" });
  });

  it("refuses a thread or project approval when the office cannot tell the thread or project", () => {
    const { rules, approvals } = setup([{ agentId: "generalist", model: OPUS }]);
    expect(rules.approveNote("generalist", OPUS, "thread")).toBe(false);
    expect(rules.approveNote("generalist", OPUS, "project")).toBe(false);
    expect(approvals).toEqual([]);
  });

  it("refuses to approve anything that is not a current note, so no request can grant itself a model", () => {
    const { rules, approvals } = setup([]);
    expect(rules.approveNote("builder", "claude-fable-5-2", "agent")).toBe(false);
    expect(approvals).toEqual([]);
  });

  it("Remove: the model needs your OK again", () => {
    const { rules, published } = setup([{ agentId: "generalist", model: OPUS, sessionId: "s1" }]);
    rules.approveNote("generalist", OPUS, "thread");
    expect(rules.remove("thread", "s1", OPUS)).toBe(true);
    expect(rules.isApproved({ agentId: "generalist", sessionId: "s1" }, OPUS)).toBe(false);
    expect(rules.view().alerts).toHaveLength(1);
    expect(rules.remove("thread", "s1", OPUS)).toBe(false);
    expect(published).toHaveLength(2);
  });

  it("Back on the rule: tells windows when an agent's change clears its note, and only then", () => {
    const { bus, published, agents } = setup([{ agentId: "generalist", model: OPUS }]);
    const agent = { agentId: "builder", state: "idle" } as const;
    bus.publish({ kind: "agent_changed", agent });
    expect(published).toHaveLength(0);
    agents[0] = { agentId: "generalist", model: "claude-sonnet-5-5" };
    bus.publish({ kind: "agent_changed", agent });
    expect(published).toHaveLength(1);
  });

  describe("a helper question's Allow for this thread", () => {
    it("records the thread's approval, from the question's own session", () => {
      const { rules, published } = setup();
      rules.approveAsked({ agentId: "builder", sessionId: "s7" }, OPUS, "thread");
      rules.approveAsked({ agentId: "builder", sessionId: "s7" }, "<not a model>", "thread");
      expect(rules.view().approvals).toEqual([
        { scope: "thread", key: "s7", model: OPUS, approvedOn: "2026-12-08" },
      ]);
      expect(published).toHaveLength(1);
    });

    it("can reach the question's project when the office knows it", () => {
      const { rules } = setup([{ agentId: "builder", sessionId: "s7", project: "next-game" }]);
      rules.approveAsked({ agentId: "builder", sessionId: "s7" }, OPUS, "project");
      expect(rules.view().approvals[0]).toMatchObject({ scope: "project", key: "next-game" });
    });

    it("records nothing for a project it cannot name", () => {
      const { rules } = setup();
      rules.approveAsked({ agentId: "builder", sessionId: "s7" }, OPUS, "project");
      expect(rules.view().approvals).toEqual([]);
    });
  });

  describe("a thread approval ends with its thread", () => {
    it("is dropped once the thread is no longer live, and the Control tower stops listing it", () => {
      const live = new Set(["s1"]);
      const { rules, bus, published } = setup([], live);
      rules.approveAsked({ agentId: "builder", sessionId: "s1" }, OPUS, "thread");
      rules.approveAsked({ agentId: "builder", sessionId: "s1" }, OPUS, "agent");
      live.clear();
      bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "idle" } });
      expect(rules.view().approvals.map((a) => a.scope)).toEqual(["agent"]);
      expect(published.length).toBeGreaterThan(1);
    });

    it("keeps the approval while the thread is live", () => {
      const live = new Set(["s1"]);
      const { rules, bus } = setup([], live);
      rules.approveAsked({ agentId: "builder", sessionId: "s1" }, OPUS, "thread");
      bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "idle" } });
      expect(rules.view().approvals).toHaveLength(1);
    });
  });

  it("Hire: pressing Hire on a bigger model is an approval for that teammate everywhere", () => {
    const { rules } = setup();
    rules.approveForTeammate("analyst", OPUS);
    expect(rules.view().approvals).toEqual([
      { scope: "agent", key: "analyst", model: OPUS, approvedOn: "2026-12-08" },
    ]);
  });

  it("allows Sonnet and Haiku without any approval", () => {
    const { rules } = setup();
    const builder = { agentId: "builder" };
    expect(rules.isApproved(builder, "claude-sonnet-5-5")).toBe(true);
    expect(rules.isApproved(builder, "claude-haiku-5-5")).toBe(true);
    expect(rules.isApproved(builder, OPUS)).toBe(false);
  });

  it("raises no alert for a shared teammate whose active session runs in an outside tool", () => {
    const { rules } = setup([
      { agentId: "generalist", model: "gemini-pro", sessionId: "ag-1", outsideTool: "Antigravity" },
    ]);
    expect(rules.view().alerts).toEqual([]);
  });
});

describe("localDate", () => {
  it("writes the computer's local date", () => {
    const date = new Date(2026, 11, 8, 23, 30);
    expect(localDate(date)).toBe("2026-12-08");
  });
});
