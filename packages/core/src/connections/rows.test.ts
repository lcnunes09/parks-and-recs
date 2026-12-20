import { describe, expect, it } from "vitest";
import { STANDING_RULES, connectionRows, rulesToPaste, type ConnectionInputs } from "./rows.ts";

const DAY = 86_400_000;
const now = Date.parse("2026-12-20T12:00:00Z");

const base: ConnectionInputs = {
  now,
  silenceDays: 3,
  computerApps: [{ name: "Claude Code in Ubuntu", connected: true }],
  localProjects: [],
  reportedProjects: [],
  hooksOffProjects: [],
  expectedEnvironments: [],
  environmentLastHeard: {},
  cloudProjects: [],
  setupLine: "curl signed-line",
};

const rows = (over: Partial<ConnectionInputs>) => connectionRows({ ...base, ...over });

describe("connection rows", () => {
  it("is calm when everything is connected", () => {
    const result = rows({});
    expect(result.everythingConnected).toBe(true);
    expect(result.notConnectedCount).toBe(0);
    expect(result.rows.every((row) => row.state === "connected")).toBe(true);
  });

  it("names a computer app that was never connected, with its fix", () => {
    const result = rows({ computerApps: [{ name: "Windows app", connected: false }] });
    const row = result.rows.find((r) => r.label === "Windows app");
    expect(row).toMatchObject({ state: "not-connected", reason: "app-not-connected" });
    expect(row?.fix?.where).toBe("In Ubuntu");
    expect(row?.fix?.text).toBe("npm run office:connect-claude");
    expect(result.notConnectedCount).toBe(1);
  });

  it("lists a project the session records show that never reported", () => {
    const result = rows({
      localProjects: [{ name: "hub", lastUsed: now - 1000 }],
      reportedProjects: ["parks-and-recs"],
    });
    expect(result.rows.find((r) => r.label === "hub")).toMatchObject({
      state: "not-connected",
      reason: "never-reported",
    });
  });

  it("does not list a project that has reported", () => {
    const result = rows({
      localProjects: [{ name: "hub", lastUsed: now }],
      reportedProjects: ["hub"],
    });
    expect(result.rows.some((r) => r.label === "hub")).toBe(false);
  });

  it("reports a project that switched hooks off, and does not offer to override it", () => {
    const result = rows({
      localProjects: [{ name: "hub", lastUsed: now }],
      hooksOffProjects: ["hub"],
    });
    const row = result.rows.find((r) => r.label === "hub");
    expect(row).toMatchObject({ state: "not-connected", reason: "hooks-off-in-project" });
    expect(row?.fix).toBeUndefined();
  });

  it("shows a named cloud environment as connected, with when it last reported", () => {
    const result = rows({
      expectedEnvironments: ["Default"],
      environmentLastHeard: { Default: now - DAY },
    });
    expect(result.rows.find((r) => r.label === "Default")).toMatchObject({
      state: "connected",
      lastHeard: now - DAY,
    });
  });

  it("shows a named environment that never reported as not heard from yet, with the setup line", () => {
    const row = rows({ expectedEnvironments: ["Work"] }).rows.find((r) => r.label === "Work");
    expect(row).toMatchObject({ state: "never-heard", reason: "environment-never-heard" });
    expect(row?.fix?.text).toBe("curl signed-line");
    expect(row?.fix?.where).toBe("In your cloud environment's setup script");
  });

  it("calls a named environment silent after the limit, not before", () => {
    const heard = (ago: number) =>
      rows({ expectedEnvironments: ["Work"], environmentLastHeard: { Work: now - ago } }).rows[1];
    expect(heard(3 * DAY - 1)?.state).toBe("connected");
    expect(heard(3 * DAY)).toMatchObject({ state: "silent", reason: "environment-silent" });
  });

  it("honours a changed silence limit", () => {
    const result = rows({
      silenceDays: 1,
      expectedEnvironments: ["Work"],
      environmentLastHeard: { Work: now - 2 * DAY },
    });
    expect(result.rows.find((r) => r.label === "Work")?.state).toBe("silent");
  });

  it("offers the standing rules to copy for each cloud project it has heard from", () => {
    const result = rows({ cloudProjects: ["news-hub", "parks-and-recs"] });
    const copies = result.rows.filter((r) => r.kind === "cloud-project");
    expect(copies.map((r) => r.label)).toEqual(["news-hub", "parks-and-recs"]);
    for (const row of copies) {
      expect(row.fix?.text).toBe(rulesToPaste());
      expect(row.fix?.where).toBe(
        "In this project's instructions (cloud threads do not read your personal file)",
      );
      expect(row.state).toBe("connected");
    }
  });

  it("never claims to know whether the rules are already in a cloud project", () => {
    const row = rows({ cloudProjects: ["news-hub"] }).rows.find((r) => r.kind === "cloud-project");
    expect(row?.note).toMatch(/cannot see/i);
  });

  it("counts silent and never-heard rows as not connected, but a copy row as connected", () => {
    const result = rows({
      expectedEnvironments: ["A", "B"],
      environmentLastHeard: { A: now - 9 * DAY },
      cloudProjects: ["news-hub"],
    });
    expect(result.notConnectedCount).toBe(2);
    expect(result.everythingConnected).toBe(false);
  });

  it("says what it cannot see, always", () => {
    expect(rows({}).footnote).toMatch(/never named or heard from cannot be listed/i);
  });

  it("uses only closed wording: reasons come from a fixed list", () => {
    const reasons = new Set([
      "app-not-connected",
      "never-reported",
      "hooks-off-in-project",
      "environment-never-heard",
      "environment-silent",
    ]);
    const result = rows({
      computerApps: [{ name: "x", connected: false }],
      localProjects: [{ name: "hub", lastUsed: now }],
      expectedEnvironments: ["Work"],
    });
    for (const row of result.rows) if (row.reason !== undefined) expect(reasons.has(row.reason)).toBe(true);
  });

  it("holds the same rules the setup command writes", () => {
    expect(STANDING_RULES.length).toBeGreaterThan(3);
    expect(rulesToPaste().split("\n")).toHaveLength(STANDING_RULES.length);
  });
});
