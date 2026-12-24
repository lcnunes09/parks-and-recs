import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDE_VERSION } from "../guide/version.ts";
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
    expect(row?.note).toMatch(/cannot read this project's instructions/i);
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

  it("holds the review and QA steps for any project with a build step", () => {
    const text = rulesToPaste();
    expect(text).toMatch(/Reviewer/);
    expect(text).toMatch(/QA tester/);
    expect(text).toMatch(/quick fix/i);
    expect(text).toMatch(/without being asked/i);
  });

  it("is the same list the public guide shows, so an edit in one place cannot be forgotten in the other", () => {
    const guide = readFileSync(
      new URL("../../../../docs/working-with-parks-and-recs.md", import.meta.url),
      "utf8",
    );
    for (const line of rulesToPaste().split("\n")) expect(guide.split("\n")).toContain(line);
  });

  it("holds the same rules the setup command writes", () => {
    expect(STANDING_RULES.length).toBeGreaterThan(3);
    // The version line, the kept-differences line and the default-model line surround the rules.
    expect(rulesToPaste().split("\n")).toHaveLength(STANDING_RULES.length + 3);
  });
});

describe("connection rows: the states the card draws", () => {
  it("counts a Windows app with no settings folder as not connected, with no command to copy", () => {
    const result = rows({
      computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: false }],
    });
    const row = result.rows.find((r) => r.label === "Windows app");
    expect(row).toMatchObject({ state: "not-connected", reason: "windows-no-folder" });
    expect(row?.fix).toBeUndefined();
    expect(row?.note).toContain("Start a thread in the app");
    expect(result.notConnectedCount).toBe(1);
  });

  it("still offers the command when the Windows settings folder was found", () => {
    const result = rows({
      computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: true }],
    });
    expect(result.rows.find((r) => r.label === "Windows app")?.fix?.text).toBe(
      "npm run office:connect-claude",
    );
  });

  it("lists an environment seen reporting but not on the list, offers Add, and does not count it", () => {
    const result = rows({ seenEnvironments: ["lab-env"] });
    const row = result.rows.find((r) => r.label === "lab-env");
    expect(row).toMatchObject({ kind: "cloud-environment", state: "not-on-list", canAdd: true });
    expect(row?.fix).toBeUndefined();
    expect(result.notConnectedCount).toBe(0);
  });

  it("keeps the rows open while something is not on the list, so Add is never hidden", () => {
    expect(rows({ seenEnvironments: ["lab-env"] }).everythingConnected).toBe(false);
  });

  it("does not list a seen environment twice once it is on the list", () => {
    const result = rows({
      expectedEnvironments: ["lab-env"],
      seenEnvironments: ["lab-env"],
      environmentLastHeard: { "lab-env": now - 1000 },
    });
    expect(result.rows.filter((r) => r.label === "lab-env")).toHaveLength(1);
    expect(result.rows.find((r) => r.label === "lab-env")?.state).toBe("connected");
  });

  it("gives a cloud project's rules as exactly the text that Copy puts on the clipboard", () => {
    const result = rows({ cloudProjects: ["Hub site"] });
    expect(result.rows.find((r) => r.kind === "cloud-project")?.fix?.text).toBe(rulesToPaste());
  });
});

describe("the library line in a cloud project's copy (shared-agent-library)", () => {
  const address = `https://relay.example/l/${"a".repeat(32)}`;

  it("ends the copy with the library line when the office has an address", () => {
    const result = rows({ cloudProjects: ["Hub site"], libraryAddress: address });
    const text = result.rows.find((r) => r.kind === "cloud-project")?.fix?.text;
    expect(text).toBe(rulesToPaste(address));
    expect(text?.split("\n").at(-1)).toBe(`Agent library: ${address}`);
  });

  it("offers the copy even when the rules are current, so the line can be added", () => {
    const result = rows({
      cloudProjects: ["Hub site"],
      cloudProjectsStatingName: ["Hub site"],
      libraryAddress: address,
    });
    expect(result.rows.find((r) => r.kind === "cloud-project")?.fix?.text).toBe(rulesToPaste(address));
  });

  it("says that each cloud project pastes this once, only when there is an address", () => {
    expect(rows({ libraryAddress: address }).footnote).toMatch(/^Each cloud project pastes this once/);
    expect(rows({}).footnote).not.toMatch(/pastes this once/);
  });

  it("leaves the line out when there is no address", () => {
    const result = rows({ cloudProjects: ["Hub site"] });
    expect(result.rows.find((r) => r.kind === "cloud-project")?.fix?.text).not.toContain("Agent library");
  });
});

describe("cloud projects and the rules block (report-project-name-for-every-thread)", () => {
  const projectRow = (result: ReturnType<typeof rows>, label: string) =>
    result.rows.find((r) => r.kind === "cloud-project" && r.label === label);

  it("names the cloud projects that still need the rules, each with Copy", () => {
    const result = rows({ cloudProjects: ["unknown"] });
    expect(result.rulesBehind).toEqual(["Other work"]);
    const row = projectRow(result, "Other work");
    expect(row?.rules).toBe("behind");
    expect(row?.fix?.text).toBe(rulesToPaste());
  });

  it("says the rules are current for a project whose threads state their name, and offers no Copy", () => {
    const result = rows({ cloudProjects: ["Next game"], cloudProjectsStatingName: ["Next game"] });
    const row = projectRow(result, "Next game");
    expect(row?.rules).toBe("current");
    expect(row?.fix).toBeUndefined();
    expect(result.rulesBehind).toEqual([]);
  });

  it("says it cannot tell for a project that reported nothing it can compare, and still offers Copy", () => {
    const result = rows({ cloudProjects: ["news-hub"] });
    const row = projectRow(result, "news-hub");
    expect(row?.rules).toBe("unknown");
    expect(row?.note).toMatch(/cannot read this project's instructions, so it cannot tell/i);
    expect(row?.fix?.text).toBe(rulesToPaste());
    expect(result.rulesBehind).toEqual([]);
  });

  it("is not a request: no state mark, no change to the not connected count", () => {
    const behind = rows({ cloudProjects: ["unknown", "news-hub"] });
    const none = rows({});
    expect(behind.notConnectedCount).toBe(none.notConnectedCount);
    expect(behind.everythingConnected).toBe(true);
    for (const row of behind.rows.filter((r) => r.kind === "cloud-project"))
      expect(row.state).toBe("connected");
  });
});

describe("connection rows: which rules version a cloud project follows (match-project-name-and-titles)", () => {
  const cloud = (over: Partial<ConnectionInputs>) =>
    rows({ cloudProjects: ["next-game"], ...over }).rows.find((r) => r.kind === "cloud-project");

  it("says 'version N, current' when the project's threads report the current version", () => {
    const row = cloud({ cloudProjectGuideVersions: { "next-game": GUIDE_VERSION } });
    expect(row).toMatchObject({ rules: "current", guideVersion: GUIDE_VERSION });
    expect(row?.note).toBe(`Rules version ${String(GUIDE_VERSION)}, current.`);
  });

  it("says 'version N, behind', lists the project, and offers the copy, when the version is older", () => {
    const result = rows({
      cloudProjects: ["next-game"],
      cloudProjectGuideVersions: { "next-game": 5 },
    });
    const row = result.rows.find((r) => r.kind === "cloud-project");
    expect(row).toMatchObject({ rules: "behind", guideVersion: 5 });
    expect(row?.note).toBe(`Rules version 5, behind (current is ${String(GUIDE_VERSION)}).`);
    expect(row?.fix?.text).toBe(rulesToPaste());
    expect(result.rulesBehind).toEqual(["next-game"]);
  });

  it("says it cannot tell when nothing was reported, as before", () => {
    const row = cloud({});
    expect(row?.rules).toBe("unknown");
    expect(row).not.toHaveProperty("guideVersion");
    expect(row?.note).toMatch(/cannot tell/);
  });

  it("keeps the older state-a-name reading when no version was reported but a name was stated", () => {
    expect(cloud({ cloudProjectsStatingName: ["next-game"] })?.rules).toBe("current");
  });
});
