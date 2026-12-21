import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { E2E_GROUPS, REST, runsInGroup } from "./e2e-groups.ts";

const specFiles = readdirSync("e2e").filter((name) => name.endsWith(".spec.ts"));

describe("browser test groups", () => {
  it("only name spec files that exist, so a rename cannot silently unbalance the groups", () => {
    for (const files of Object.values(E2E_GROUPS)) {
      for (const file of files) expect(specFiles).toContain(file);
    }
  });

  it("never put one spec file in two groups", () => {
    const named = Object.values(E2E_GROUPS).flat();
    expect(new Set(named).size).toBe(named.length);
  });

  it("runs every spec file in exactly one group, including a file nobody has named yet", () => {
    const groups = [...Object.keys(E2E_GROUPS), REST];
    for (const file of [...specFiles, "brand-new.spec.ts"]) {
      const runsIn = groups.filter((group) => runsInGroup(group, file));
      expect(runsIn, file).toHaveLength(1);
    }
  });

  it("keeps the catch-all group small, so new files cannot quietly push one CI machine past its time limit", () => {
    // "rest" took 11 of its 12 minutes when it held 27 files. When this fails, move a few files into a named group
    // (and add that group to the CI matrix) instead of raising the limit.
    const inRest = specFiles.filter((file) => runsInGroup(REST, file));
    // 21 since the release board clean-up pictures (about 2 minutes) joined it: "rest" is the quickest group
    // (about 6 minutes of 12), and the other three were at their limit.
    expect(inRest.length).toBeLessThanOrEqual(21);
  });

  it("runs everything when no group is chosen", () => {
    for (const file of specFiles) expect(runsInGroup(undefined, file)).toBe(true);
  });

  it("refuses a group name that does not exist, so a typo in CI fails loudly instead of running nothing", () => {
    expect(() => runsInGroup("desing", "life.spec.ts")).toThrow(/desing/);
  });
});
