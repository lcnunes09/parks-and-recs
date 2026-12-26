import { describe, expect, it } from "vitest";
import { connectionPieces, refusalWords, type MissingPiece, type ProjectReads } from "./connection-pieces.ts";

const ALL_CODES: readonly MissingPiece[] = [
  "not-connected",
  "not-listed",
  "not-installed",
  "no-rule",
  "rule-skippable",
  "no-sign-in",
  "plan-blocks-rule",
  "other-rule",
];

const GOOD: ProjectReads = { installed: true, requiresPullRequest: true, appCanBypass: false };

describe("connectionPieces (the three pieces of a Rosa connection)", () => {
  it("reads all three as ok when listed, installed, ruled and not skippable", () => {
    expect(connectionPieces(true, GOOD)).toEqual({
      list: "ok",
      installed: "ok",
      rule: "ok",
      missing: undefined,
    });
  });

  it("says only 'not connected' when the project is not listed and GitHub was not looked at", () => {
    expect(connectionPieces(false)).toEqual({
      list: "missing",
      installed: "unknown",
      rule: "unknown",
      missing: "not-connected",
    });
  });

  it("names the App install when it is not installed, even if the project is not listed", () => {
    const pieces = connectionPieces(false, { ...GOOD, installed: false });
    expect(pieces.installed).toBe("missing");
    expect(pieces.rule).toBe("unknown");
    expect(pieces.missing).toBe("not-installed");
  });

  it("puts the owner's own step (the install) before the automatic ones", () => {
    expect(
      connectionPieces(false, { installed: false, requiresPullRequest: false, appCanBypass: false }).missing,
    ).toBe("not-installed");
  });

  it("names the list when installed but not yet listed (the office adds it by itself)", () => {
    expect(connectionPieces(false, GOOD).missing).toBe("not-listed");
  });

  it("names the missing rule when listed and installed without a pull-request rule", () => {
    const pieces = connectionPieces(true, { ...GOOD, requiresPullRequest: false });
    expect(pieces.rule).toBe("missing");
    expect(pieces.missing).toBe("no-rule");
  });

  it("names a rule that Rosa's App can skip as unsafe", () => {
    const pieces = connectionPieces(true, { ...GOOD, appCanBypass: true });
    expect(pieces.missing).toBe("rule-skippable");
    expect(pieces.rule).toBe("missing");
  });

  it("names only the first missing piece", () => {
    expect(
      connectionPieces(false, { installed: true, requiresPullRequest: false, appCanBypass: false }).missing,
    ).toBe("not-listed");
  });

  it("reads installed and rule as unknown when the reads were not possible", () => {
    const pieces = connectionPieces(true);
    expect(pieces).toMatchObject({ list: "ok", installed: "unknown", rule: "unknown", missing: undefined });
  });
});

describe("stops the office cannot finish by itself (rosa-connect-new-repos)", () => {
  it("names a rule that exists but does not need a pull request, and leaves it alone", () => {
    const pieces = connectionPieces(true, { ...GOOD, requiresPullRequest: false, otherRule: true });
    expect(pieces.missing).toBe("other-rule");
    expect(pieces.rule).toBe("missing");
  });

  it("names why the rule could not be made when the last try said so", () => {
    const reads = { ...GOOD, requiresPullRequest: false };
    expect(connectionPieces(true, reads, "no-sign-in").missing).toBe("no-sign-in");
    expect(connectionPieces(true, reads, "plan-blocks-rule").missing).toBe("plan-blocks-rule");
  });

  it("ignores a stale stop once the rule is in place", () => {
    expect(connectionPieces(true, GOOD, "no-sign-in").missing).toBeUndefined();
  });
});

describe("refusalWords (what the asking thread reads)", () => {
  it("says the owner needs to install Rosa's App and the office does the rest", () => {
    expect(refusalWords("not-installed")).toMatch(/install Rosa's App/);
    expect(refusalWords("not-installed")).toMatch(/office does the rest/);
  });

  it("says the office is setting the main-line rule", () => {
    expect(refusalWords("no-rule")).toMatch(/setting the main-line rule/);
  });

  it("says what is wrong with a rule Rosa's App can skip", () => {
    expect(refusalWords("rule-skippable")).toMatch(/skip/);
  });

  it("says the project is not connected yet and the owner installs the App first, never that anything is added", () => {
    expect(refusalWords("not-connected")).toMatch(/not connected yet/);
    expect(refusalWords("not-connected")).toMatch(/installs Rosa's App/);
    expect(refusalWords("not-connected")).not.toMatch(/adding/);
  });

  it("says the office is adding the project to the release list", () => {
    expect(refusalWords("not-listed")).toMatch(/release list/);
  });

  it("says why the rule could not be made, in three more fixed sentences", () => {
    expect(refusalWords("no-sign-in")).toMatch(/GitHub sign-in/);
    expect(refusalWords("plan-blocks-rule")).toMatch(/free plan/);
    expect(refusalWords("other-rule")).toMatch(/never edits/);
  });

  it("never carries a key, token or path", () => {
    for (const code of ALL_CODES) expect(refusalWords(code)).not.toMatch(/token|key|\/|secret/i);
  });
});
