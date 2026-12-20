import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { SqliteModelApprovals } from "./sqlite-model-approvals.ts";

const approval = (scope: "thread" | "project" | "agent", key: string, model: string, approvedOn: string) =>
  ({ scope, key, model, approvedOn }) as const;

describe("SqliteModelApprovals (spec: Standing approvals)", () => {
  it("starts empty", () => {
    expect(SqliteModelApprovals.open(":memory:").list()).toEqual([]);
  });

  it("remembers an approval with its date, once per reach and model", () => {
    const store = SqliteModelApprovals.open(":memory:");
    store.add(approval("agent", "builder", "claude-opus-5-5", "2026-12-08"));
    store.add(approval("agent", "builder", "claude-opus-5-5", "2026-12-09"));
    store.add(approval("agent", "reviewer", "claude-fable-5-2", "2026-12-08"));
    expect(store.list()).toEqual([
      approval("agent", "builder", "claude-opus-5-5", "2026-12-09"),
      approval("agent", "reviewer", "claude-fable-5-2", "2026-12-08"),
    ]);
  });

  it("keeps a thread, a project and a teammate approval apart, even with the same key", () => {
    const store = SqliteModelApprovals.open(":memory:");
    store.add(approval("thread", "x", "claude-opus-5-5", "2026-12-20"));
    store.add(approval("project", "x", "claude-opus-5-5", "2026-12-20"));
    store.add(approval("agent", "x", "claude-opus-5-5", "2026-12-20"));
    expect(store.list().map((a) => a.scope)).toEqual(["agent", "project", "thread"]);
  });

  it("Remove: forgets one approval and keeps the rest", () => {
    const store = SqliteModelApprovals.open(":memory:");
    store.add(approval("agent", "builder", "claude-opus-5-5", "2026-12-08"));
    store.add(approval("agent", "builder", "claude-fable-5-2", "2026-12-08"));
    expect(store.remove("agent", "builder", "claude-opus-5-5")).toBe(true);
    expect(store.remove("agent", "builder", "claude-opus-5-5")).toBe(false);
    expect(store.list().map((a) => a.model)).toEqual(["claude-fable-5-2"]);
  });

  it("Remove only touches the reach it names", () => {
    const store = SqliteModelApprovals.open(":memory:");
    store.add(approval("thread", "x", "claude-opus-5-5", "2026-12-20"));
    expect(store.remove("project", "x", "claude-opus-5-5")).toBe(false);
    expect(store.list()).toHaveLength(1);
  });

  it("keeps the earlier teammate approvals, now as teammate-wide approvals (migration)", () => {
    const dir = `${process.env.TMPDIR ?? "/tmp"}/approvals-${String(Date.now())}-${String(Math.random()).slice(2)}.db`;
    const old = new Database(dir);
    old.exec(
      `CREATE TABLE model_approvals (agent_id TEXT NOT NULL, model TEXT NOT NULL, approved_on TEXT NOT NULL, PRIMARY KEY (agent_id, model))`,
    );
    old
      .prepare("INSERT INTO model_approvals VALUES (?, ?, ?)")
      .run("builder", "claude-opus-5-5", "2026-12-08");
    old.close();
    const store = SqliteModelApprovals.open(dir);
    expect(store.list()).toEqual([approval("agent", "builder", "claude-opus-5-5", "2026-12-08")]);
    store.close();
    // Opening again does not migrate twice or lose anything.
    const again = SqliteModelApprovals.open(dir);
    expect(again.list()).toHaveLength(1);
    again.close();
  });
});
