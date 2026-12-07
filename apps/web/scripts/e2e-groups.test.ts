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

  it("runs everything when no group is chosen", () => {
    for (const file of specFiles) expect(runsInGroup(undefined, file)).toBe(true);
  });

  it("refuses a group name that does not exist, so a typo in CI fails loudly instead of running nothing", () => {
    expect(() => runsInGroup("desing", "life.spec.ts")).toThrow(/desing/);
  });
});
