import { describe, expect, it } from "vitest";
import { SqliteModelApprovals } from "./sqlite-model-approvals.ts";

describe("SqliteModelApprovals (spec: Standing approvals)", () => {
  it("starts empty", () => {
    expect(SqliteModelApprovals.open(":memory:").list()).toEqual([]);
  });

  it("remembers an approval with its date, once per agent and model", () => {
    const store = SqliteModelApprovals.open(":memory:");
    store.add({ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" });
    store.add({ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-09" });
    store.add({ agentId: "reviewer", model: "claude-fable-5-2", approvedOn: "2026-12-08" });
    expect(store.list()).toEqual([
      { agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-09" },
      { agentId: "reviewer", model: "claude-fable-5-2", approvedOn: "2026-12-08" },
    ]);
  });

  it("Remove: forgets one approval and keeps the rest", () => {
    const store = SqliteModelApprovals.open(":memory:");
    store.add({ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" });
    store.add({ agentId: "builder", model: "claude-fable-5-2", approvedOn: "2026-12-08" });
    expect(store.remove("builder", "claude-opus-5-5")).toBe(true);
    expect(store.remove("builder", "claude-opus-5-5")).toBe(false);
    expect(store.list().map((a) => a.model)).toEqual(["claude-fable-5-2"]);
  });
});
