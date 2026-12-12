import { describe, expect, it } from "vitest";
import { HEALTHY } from "./fake-github.ts";
import type { ReleaseFacts } from "./github-port.ts";
import { failures, proposeVersion, runChecks } from "./checks.ts";

const ask = { version: "v1.1.0", notes: "- Adds a thing", mustGoFirst: [] as number[] };
const withFacts = (change: Partial<ReleaseFacts>) => ({ ...HEALTHY, ...change });
const failed = (facts: ReleaseFacts, a = ask) => failures(runChecks(facts, a)).map((c) => c.id);

describe("checks before every release (spec: Checks before every release)", () => {
  it("a healthy project passes every check", () => {
    expect(failed(HEALTHY)).toEqual([]);
  });

  it("not connected: the app is missing, or the rule is missing, or the app can bypass the rule", () => {
    expect(failed(withFacts({ installed: false }))).toEqual(["connected"]);
    expect(failed(withFacts({ requiresPullRequest: false }))).toEqual(["connected"]);
    expect(failed(withFacts({ appCanBypass: true }))).toEqual(["connected"]);
  });

  it("says which step is missing in plain words", () => {
    const reasons = (change: Partial<ReleaseFacts>) =>
      failures(runChecks(withFacts(change), ask))
        .map((c) => c.reason)
        .join(" ");
    expect(reasons({ installed: false })).toMatch(/grant Rosa/i);
    expect(reasons({ requiresPullRequest: false })).toMatch(/needs a pull request/i);
    expect(reasons({ appCanBypass: true })).toMatch(/not be allowed to skip/i);
  });

  it("main is not green: failing, still running, or unknown all stop", () => {
    for (const mainChecks of ["failing", "running", "unknown"] as const) {
      expect(failed(withFacts({ mainChecks }))).toEqual(["main-green"]);
    }
  });

  it("a release-blocker pull request, or one the owner named, is still open", () => {
    expect(failed(withFacts({ openBlockers: [9] }))).toEqual(["blockers"]);
    expect(failed(withFacts({ openPulls: [12] }), { ...ask, mustGoFirst: [12] })).toEqual(["blockers"]);
    expect(failed(withFacts({ openPulls: [13] }), { ...ask, mustGoFirst: [12] })).toEqual([]);
  });

  it("nothing new since the last release", () => {
    expect(failed(withFacts({ commitsSinceLastTag: 0 }))).toEqual(["new-changes"]);
  });

  it("the first release of a project has changes by definition when it has commits", () => {
    expect(failed(withFacts({ lastTag: undefined, existingTags: [], commitsSinceLastTag: 5 }))).toEqual([]);
  });

  it("version already used, or not in the usual style", () => {
    expect(failed(HEALTHY, { ...ask, version: "v1.0.0" })).toEqual(["new-version"]);
    expect(failed(HEALTHY, { ...ask, version: "release 2" })).toEqual(["new-version"]);
    expect(failed(HEALTHY, { ...ask, version: "v1.0.0-../x" })).toEqual(["new-version"]);
  });

  it("notes with pull request links are fine, but real secrets next to them still stop", () => {
    const links = "- Add a lamp ([#123](https://github.com/lcnunes09/parks-and-recs/pull/123)) (#123)";
    expect(failed(HEALTHY, { ...ask, notes: links })).toEqual([]);
    const token = "aB3dE5gH".repeat(4);
    expect(failed(HEALTHY, { ...ask, notes: `${links}\n- ${token}` })).toEqual(["notes"]);
    const pem = "-----BEGIN RSA " + "PRIVATE KEY-----";
    expect(failed(HEALTHY, { ...ask, notes: `${links}\n${pem}` })).toEqual(["notes"]);
    expect(
      failed(HEALTHY, { ...ask, notes: `https://github.com/sk-ant-api03-${"x".repeat(12)}/r/pull/1` }),
    ).toEqual(["notes"]);
  });

  it("empty notes, or notes with a key in them, stop", () => {
    expect(failed(HEALTHY, { ...ask, notes: "   " })).toEqual(["notes"]);
    const key = `sk-ant-api03-${"x".repeat(40)}`;
    expect(failed(HEALTHY, { ...ask, notes: `- uses ${key}` })).toEqual(["notes"]);
  });
});

describe("version proposal (suggestion only)", () => {
  it("fix is a patch, feat a minor, breaking a major", () => {
    expect(proposeVersion("v1.2.3", ["fix"])).toBe("v1.2.4");
    expect(proposeVersion("v1.2.3", ["fix", "feat"])).toBe("v1.3.0");
    expect(proposeVersion("v1.2.3", ["feat!"])).toBe("v2.0.0");
    expect(proposeVersion(undefined, ["feat"])).toBe("v0.1.0");
    expect(proposeVersion("weird", ["fix"])).toBe("v0.1.0");
  });
});
