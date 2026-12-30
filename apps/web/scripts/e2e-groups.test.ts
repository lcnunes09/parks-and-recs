import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  assignGroups,
  DEFAULT_FILE_SECONDS,
  DESIGN_GROUP_NAMES,
  E2E_FILE_SECONDS,
  GROUP_BUDGET_SECONDS,
  GROUP_COUNT,
  GROUP_NAMES,
  groupLoad,
  isDesignSpec,
  runsInGroup,
  SMOKE_GROUP_NAMES,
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

  it("balances each suite's groups by time, not by file count", () => {
    const groups = new Map(Object.entries(assignGroups(specFiles)));
    for (const suite of [SMOKE_GROUP_NAMES, DESIGN_GROUP_NAMES]) {
      const loads = suite.map((name) => groupLoad(groups.get(name) ?? []));
      const average = loads.reduce((sum, load) => sum + load, 0) / loads.length;
      // The slowest group may be at most a quarter above the average, and the quickest at most a quarter below it.
      expect(Math.max(...loads)).toBeLessThanOrEqual(average * 1.25);
      expect(Math.min(...loads)).toBeGreaterThanOrEqual(average * 0.75);
    }
  });

  it("routes design screenshot specs to design groups and functional specs to smoke groups", () => {
    expect(isDesignSpec("design.spec.ts")).toBe(true);
    expect(isDesignSpec("install-status-design.spec.ts")).toBe(true);
    expect(isDesignSpec("life.spec.ts")).toBe(false);
    expect(isDesignSpec("release-requests.spec.ts")).toBe(false);

    const groups = new Map(Object.entries(assignGroups(specFiles)));
    for (const name of SMOKE_GROUP_NAMES) {
      for (const file of groups.get(name) ?? []) expect(isDesignSpec(file), `${name}: ${file}`).toBe(false);
    }
    for (const name of DESIGN_GROUP_NAMES) {
      for (const file of groups.get(name) ?? []) expect(isDesignSpec(file), `${name}: ${file}`).toBe(true);
    }
  });

  it("splits a pile of equal smoke files evenly and puts the slowest file first in its suite", () => {
    const files = Array.from({ length: SMOKE_GROUP_NAMES.length + 1 }, (_, i) => `untimed-${i}.spec.ts`);
    const smokeGroups = new Map(Object.entries(assignGroups(files)));
    // Nobody is timed, so every file counts the default: each smoke group holds one file and the extra doubles up.
    const sizes = SMOKE_GROUP_NAMES.map((name) => (smokeGroups.get(name) ?? []).length);
    expect(Math.max(...sizes)).toBe(2);
    expect(groupLoad(["untimed-0.spec.ts"])).toBe(DEFAULT_FILE_SECONDS);

    const full = new Map(Object.entries(assignGroups(specFiles)));
    const [slowestDesign] =
      Object.entries(E2E_FILE_SECONDS)
        .filter(([file]) => isDesignSpec(file))
        .sort((a, b) => b[1] - a[1])[0] ?? [];
    expect(full.get(DESIGN_GROUP_NAMES[0] ?? "")?.[0]).toBe(slowestDesign);
    expect(GROUP_COUNT).toBe(SMOKE_GROUP_NAMES.length + DESIGN_GROUP_NAMES.length);
  });

  it("lists the same smoke and design groups in the CI matrices as the code", () => {
    const workflow = readFileSync("../../.github/workflows/ci.yml", "utf8");
    const matches = [...workflow.matchAll(/group:\s*\[([^\]]*)\]/g)].map((m) =>
      (m[1] ?? "").split(",").map((name) => name.trim()),
    );
    expect(matches).toEqual([[...SMOKE_GROUP_NAMES], [...DESIGN_GROUP_NAMES]]);
  });

  it("runs everything when no group is chosen", () => {
    for (const file of specFiles) expect(runsInGroup(undefined, file, specFiles)).toBe(true);
    for (const file of specFiles) expect(runsInGroup("", file, specFiles)).toBe(true);
  });

  it("refuses a group name that does not exist, so a typo in CI fails loudly instead of running nothing", () => {
    expect(() => runsInGroup("desing", "life.spec.ts", specFiles)).toThrow(/desing/);
  });
});
