import { MAX_FIX_TEXT_LENGTH, connectionRows } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { parseConnections } from "./connections-view.ts";

const real = connectionRows({
  now: 1_000_000,
  silenceDays: 3,
  computerApps: [{ name: "Windows app", connected: false, settingsFolderFound: false }],
  localProjects: [{ name: "hub", lastUsed: 900_000 }],
  reportedProjects: [],
  hooksOffProjects: [],
  expectedEnvironments: ["Hub cloud"],
  environmentLastHeard: {},
  seenEnvironments: ["lab-env"],
  cloudProjects: ["Hub site"],
  setupLine: "SIGNED",
});

describe("reading the connections the office sends", () => {
  it("accepts exactly what the office builds, through JSON", () => {
    expect(parseConnections(JSON.parse(JSON.stringify(real)))).toEqual(real);
  });

  it("carries the counts of cloud threads heard, and drops them when they are not plain counts", () => {
    const hearing = {
      heard: 2,
      hidden: { quiet: 1, chat: 0 },
      projects: [{ project: "hub", heard: 2, hidden: 1 }],
      silent: [{ project: "next-game", lastHeardAt: 5 }],
    };
    expect(parseConnections(JSON.parse(JSON.stringify({ ...real, hearing })))?.hearing).toEqual(hearing);
    expect(parseConnections({ ...real, hearing: { ...hearing, heard: -1 } })?.hearing).toBeUndefined();
    expect(
      parseConnections({ ...real, hearing: { ...hearing, projects: [{ project: 5 }] } })?.hearing,
    ).toBeUndefined();
    // The card itself still shows when only the counts are bad.
    expect(parseConnections({ ...real, hearing: "x" })).toBeDefined();
  });

  it("carries the rules facts of cloud projects, and ignores a bad value", () => {
    const withRules = connectionRows({
      ...{ now: 1_000_000, silenceDays: 3, computerApps: [], localProjects: [], reportedProjects: [] },
      hooksOffProjects: [],
      expectedEnvironments: [],
      environmentLastHeard: {},
      cloudProjects: ["unknown", "Next game", "hub"],
      cloudProjectsStatingName: ["Next game"],
    });
    expect(withRules.rulesBehind).toEqual(["Other work"]);
    expect(parseConnections(JSON.parse(JSON.stringify(withRules)))).toEqual(withRules);
    const odd: unknown = { ...withRules, rulesBehind: "x" };
    expect(parseConnections(odd)?.rulesBehind).toEqual([]);
    const badRow: unknown = { ...withRules, rows: withRules.rows.map((row) => ({ ...row, rules: "maybe" })) };
    expect(parseConnections(badRow)).toBeUndefined();
  });

  it("refuses anything that is not that shape", () => {
    expect(parseConnections(undefined)).toBeUndefined();
    expect(parseConnections({ rows: "x" })).toBeUndefined();
    expect(parseConnections({ ...real, rows: [{ ...real.rows[0], state: "green" }] })).toBeUndefined();
    expect(parseConnections({ ...real, rows: [{ ...real.rows[0], kind: "other" }] })).toBeUndefined();
    expect(parseConnections({ ...real, rows: [{ ...real.rows[0], reason: "because" }] })).toBeUndefined();
    expect(parseConnections({ ...real, notConnectedCount: -1 })).toBeUndefined();
    expect(
      parseConnections({ ...real, rows: [{ ...real.rows[0], label: "x".repeat(300) }] }),
    ).toBeUndefined();
  });

  it("refuses a fix whose text is not text", () => {
    const row = { ...real.rows[1], fix: { where: "In Ubuntu", text: 5 } };
    expect(parseConnections({ ...real, rows: [row] })).toBeUndefined();
  });

  it("accepts a copy-this text of exactly the shared limit and refuses one character more", () => {
    const withFixOf = (length: number) => {
      const rows = real.rows.map((row, index) =>
        index === 0 ? { ...row, fix: { where: "here", text: "x".repeat(length) } } : row,
      );
      return parseConnections({ ...real, rows });
    };
    const accepted = withFixOf(MAX_FIX_TEXT_LENGTH);
    expect(accepted?.rows[0]?.fix?.text).toHaveLength(MAX_FIX_TEXT_LENGTH);
    expect(withFixOf(MAX_FIX_TEXT_LENGTH + 1)).not.toEqual(accepted);
    expect(withFixOf(MAX_FIX_TEXT_LENGTH + 1)?.rows[0]?.fix).toBeUndefined();
  });

  it("keeps the 'checking' and 'could not be checked' states, and drops anything else", () => {
    expect(
      parseConnections(JSON.parse(JSON.stringify({ ...real, thisComputer: "checking" })))?.thisComputer,
    ).toBe("checking");
    expect(
      parseConnections(JSON.parse(JSON.stringify({ ...real, thisComputer: "unreadable" })))?.thisComputer,
    ).toBe("unreadable");
    expect(
      parseConnections(JSON.parse(JSON.stringify({ ...real, thisComputer: "<b>x</b>" })))?.thisComputer,
    ).toBeUndefined();
  });
});
