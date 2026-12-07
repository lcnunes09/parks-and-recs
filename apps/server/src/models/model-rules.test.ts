import type { ModelApproval } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { localDate, ModelRules } from "./model-rules.ts";

const sonnet = { id: "claude-sonnet-5-5", source: "team-default" } as const;

function setup(reported: { agentId: string; model?: string }[] = []) {
  const approvals: ModelApproval[] = [];
  const store = {
    list: () => [...approvals],
    add: (a: ModelApproval) => {
      const at = approvals.findIndex((x) => x.agentId === a.agentId && x.model === a.model);
      if (at >= 0) approvals.splice(at, 1);
      approvals.push(a);
    },
    remove: (agentId: string, model: string) => {
      const at = approvals.findIndex((x) => x.agentId === agentId && x.model === model);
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
    bus,
    today: () => "2026-12-08",
  });
  rules.start();
  return { rules, bus, published, agents, approvals };
}

describe("ModelRules", () => {
  it("shows alerts for models you did not approve, and none for Sonnet", () => {
    const { rules } = setup([
      { agentId: "generalist", model: "claude-opus-5-5" },
      { agentId: "builder", model: "claude-sonnet-5-5" },
    ]);
    expect(rules.view()).toEqual({
      approvals: [],
      alerts: [{ agentId: "generalist", model: "claude-opus-5-5", where: "session" }],
    });
  });

  it("Approve from the alert: records a standing approval with today's date and clears the alert", () => {
    const { rules, published } = setup([{ agentId: "generalist", model: "claude-opus-5-5" }]);
    expect(rules.approveAlert("generalist", "claude-opus-5-5")).toBe(true);
    expect(rules.view()).toEqual({
      approvals: [{ agentId: "generalist", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
      alerts: [],
    });
    expect(published).toHaveLength(1);
    expect(rules.isApproved("generalist", "claude-opus-5-5[1m]")).toBe(true);
  });

  it("refuses to approve anything that is not a current alert, so no request can grant itself a model", () => {
    const { rules, approvals } = setup([]);
    expect(rules.approveAlert("builder", "claude-fable-5-2")).toBe(false);
    expect(approvals).toEqual([]);
  });

  it("Remove: the model needs your OK again", () => {
    const { rules, published } = setup([{ agentId: "generalist", model: "claude-opus-5-5" }]);
    rules.approveAlert("generalist", "claude-opus-5-5");
    expect(rules.remove("generalist", "claude-opus-5-5")).toBe(true);
    expect(rules.isApproved("generalist", "claude-opus-5-5")).toBe(false);
    expect(rules.view().alerts).toHaveLength(1);
    expect(rules.remove("generalist", "claude-opus-5-5")).toBe(false);
    expect(published).toHaveLength(2);
  });

  it("Back on the rule: tells windows when an agent's change clears its alert, and only then", () => {
    const { bus, published, agents } = setup([{ agentId: "generalist", model: "claude-opus-5-5" }]);
    const agent = { agentId: "builder", state: "idle" } as const;
    bus.publish({ kind: "agent_changed", agent });
    expect(published).toHaveLength(0);
    agents[0] = { agentId: "generalist", model: "claude-sonnet-5-5" };
    bus.publish({ kind: "agent_changed", agent });
    expect(published).toHaveLength(1);
  });

  it("Always: a yes on a model question becomes a standing approval", () => {
    const { rules, published } = setup();
    rules.approveAsked("builder", "claude-opus-5-5");
    rules.approveAsked("builder", "<not a model>");
    expect(rules.view().approvals).toEqual([
      { agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" },
    ]);
    expect(published).toHaveLength(1);
  });

  it("allows Sonnet and Haiku without any approval", () => {
    const { rules } = setup();
    expect(rules.isApproved("builder", "claude-sonnet-5-5")).toBe(true);
    expect(rules.isApproved("builder", "claude-haiku-5-5")).toBe(true);
    expect(rules.isApproved("builder", "claude-opus-5-5")).toBe(false);
  });
});

describe("localDate", () => {
  it("writes the computer's local date", () => {
    const date = new Date(2026, 11, 8, 23, 30);
    expect(localDate(date)).toBe("2026-12-08");
  });
});
