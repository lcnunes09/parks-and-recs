import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  assignGroups,
  DEFAULT_FILE_SECONDS,
  E2E_FILE_SECONDS,
  GROUP_BUDGET_SECONDS,
  GROUP_COUNT,
  GROUP_NAMES,
  groupLoad,
  runsInGroup,
} from "./e2e-groups.ts";

const specFiles = readdirSync("e2e").filter((name) => name.endsWith(".spec.ts"));

describe("browser test groups", () => {
  it("only time spec files that exist, so a rename cannot leave a stale number behind", () => {
    for (const file of Object.keys(E2E_FILE_SECONDS)) expect(specFiles).toContain(file);
  });

  it("has a measured time for every spec file, so the balance is never a guess (copy it from the CI log)", () => {
    const timed = new Set(Object.keys(E2E_FILE_SECONDS));
    const untimed = specFiles.filter((file) => !timed.has(file));
    expect(
      untimed,
      `New browser test file(s) have no time in E2E_FILE_SECONDS (apps/web/scripts/e2e-groups.ts). Add one line per file with its ` +
        `seconds from the CI browser log (the per-test times of its jobs, summed), or a rough 30 for now.`,
    ).toEqual([]);
  });

  it("runs every spec file in exactly one group, including a file nobody has timed yet", () => {
    const files = [...specFiles, "brand-new.spec.ts"];
    const groups = assignGroups(files);
    expect(Object.keys(groups)).toEqual([...GROUP_NAMES]);
    const placed = Object.values(groups).flat();
    expect([...placed].sort()).toEqual([...files].sort());
    for (const file of files) {
      const runsIn = GROUP_NAMES.filter((group) => runsInGroup(group, file, files));
      expect(runsIn, file).toHaveLength(1);
    }
  });

  it("gives the same answer every time, so two CI machines never disagree about who runs what", () => {
    expect(assignGroups(specFiles)).toEqual(assignGroups([...specFiles].reverse()));
  });

  it("keeps every group inside its time budget, so a new file cannot quietly push one CI machine to its limit", () => {
    // The CI limit is 12 minutes per machine. When this fails, add a group: raise GROUP_COUNT in e2e-groups.ts and
    // add the new name to the matrix in .github/workflows/ci.yml (the test below checks they match).
    const groups = assignGroups(specFiles);
    for (const [name, files] of Object.entries(groups)) {
      expect(
        groupLoad(files),
        `${name} is over its time budget. Raise GROUP_COUNT in apps/web/scripts/e2e-groups.ts and add the new group-N name to the ` +
          `browser matrix in .github/workflows/ci.yml.`,
      ).toBeLessThanOrEqual(GROUP_BUDGET_SECONDS);
    }
  });

  it("balances the groups by time, not by file count", () => {
    const loads = Object.values(assignGroups(specFiles)).map(groupLoad);
    const average = loads.reduce((sum, load) => sum + load, 0) / loads.length;
    // The slowest group may be at most a quarter above the average, and the quickest at most a quarter below it.
    expect(Math.max(...loads)).toBeLessThanOrEqual(average * 1.25);
    expect(Math.min(...loads)).toBeGreaterThanOrEqual(average * 0.75);
  });

  it("splits a pile of equal files evenly and puts the slowest file first on a machine of its own", () => {
    const files = Array.from({ length: GROUP_COUNT + 1 }, (_, i) => `untimed-${i}.spec.ts`);
    const groups = assignGroups(files);
    // Nobody is timed, so every file counts the default: each group holds one file and the extra file doubles up.
    const sizes = Object.values(groups).map((list) => list.length);
    expect(Math.max(...sizes)).toBe(2);
    expect(groupLoad(["untimed-0.spec.ts"])).toBe(DEFAULT_FILE_SECONDS);
    const [slowest] = Object.entries(E2E_FILE_SECONDS).sort((a, b) => b[1] - a[1])[0] ?? [];
    const home = Object.values(assignGroups(specFiles)).find((list) => list.includes(slowest ?? ""));
    expect(home?.[0]).toBe(slowest);
  });

  it("lists the same groups in the CI matrix as the code, so a group can never be left out of CI", () => {
    const workflow = readFileSync("../../.github/workflows/ci.yml", "utf8");
    const listed = /group:\s*\[([^\]]*)\]/.exec(workflow)?.[1];
    expect(listed, "the browser job needs a group matrix").toBeDefined();
    const inCi = (listed ?? "").split(",").map((name) => name.trim());
    expect(inCi).toEqual([...GROUP_NAMES]);
  });

  it("runs everything when no group is chosen", () => {
    for (const file of specFiles) expect(runsInGroup(undefined, file, specFiles)).toBe(true);
    for (const file of specFiles) expect(runsInGroup("", file, specFiles)).toBe(true);
  });

  it("refuses a group name that does not exist, so a typo in CI fails loudly instead of running nothing", () => {
    expect(() => runsInGroup("desing", "life.spec.ts", specFiles)).toThrow(/desing/);
  });
});
