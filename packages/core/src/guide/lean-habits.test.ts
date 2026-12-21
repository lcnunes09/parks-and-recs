import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideBlock } from "./block.ts";
import { LEAN_HABITS, MAX_STANDING_RULES } from "./lean-habits.ts";
import { STANDING_RULES } from "./rules.ts";
import { GUIDE_CHANGES } from "./version.ts";

const read = (path: string): string => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");

describe("the five lean habits in the standing rules", () => {
  it("are the last five lines, in the agreed words and order", () => {
    expect(LEAN_HABITS).toHaveLength(5);
    expect(STANDING_RULES.slice(-5)).toEqual([...LEAN_HABITS]);
  });

  it("keep the rules before them as they were (13 lines)", () => {
    expect(STANDING_RULES.slice(0, -5)).toHaveLength(13);
  });

  it("ask before using a model the owner has not approved", () => {
    expect(LEAN_HABITS[1]).toMatch(/not already approved, ask the owner first/);
  });
});

describe("the size cap", () => {
  it("is 18 lines in total and the list fits it", () => {
    expect(MAX_STANDING_RULES).toBe(18);
    expect(STANDING_RULES.length).toBeLessThanOrEqual(MAX_STANDING_RULES);
  });
});

describe("where the habits show up", () => {
  it("the copy-this block holds them", () => {
    const lines = guideBlock().split("\n");
    for (const habit of LEAN_HABITS) expect(lines).toContain(habit);
  });

  it("the guide's copy-this block holds them", () => {
    const lines = read("docs/working-with-parks-and-recs.md").split("\n");
    for (const habit of LEAN_HABITS) expect(lines).toContain(habit);
  });

  it("the guide's change list names them", () => {
    expect(GUIDE_CHANGES.find((change) => change.version === 2)?.summary).toMatch(/lean/i);
  });

  it("the explanation page lists each habit in the same words and says no saving is promised", () => {
    const page = read("docs/lean-token-use.md");
    for (const habit of LEAN_HABITS) expect(page).toContain(habit);
    expect(page).toMatch(/no saving is promised/i);
    expect(page).toMatch(/Tokens tab/);
    expect(page).toMatch(/18 lines/);
  });

  it("this project's CLAUDE.md tells sessions to follow them and names the page", () => {
    const claude = read("CLAUDE.md");
    expect(claude).toMatch(/lean token habits/i);
    expect(claude).toContain("docs/lean-token-use.md");
  });
});
