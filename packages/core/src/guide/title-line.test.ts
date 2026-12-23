import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideBlock } from "./block.ts";
import { MAX_STANDING_RULES } from "./lean-habits.ts";
import { STANDING_RULES } from "./rules.ts";
import { GUIDE_CHANGES } from "./version.ts";

/* Change `read-cloud-thread-titles-from-app`: the shared rules ask for a `Thread title:` line beside Role and Feature. */

const read = (path: string): string => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const guide = read("docs/working-with-parks-and-recs.md");
const flat = (text: string): string => text.replace(/\s+/g, " ");
const sectionOf = (heading: string): string =>
  guide.split(/^## /m).find((part) => part.startsWith(`${heading}\n`)) ?? "";

describe("the title line in the shared rules", () => {
  it("is asked for in the first rule, without adding a rule", () => {
    expect(STANDING_RULES[0]).toContain('`Thread title: "<the title>"`');
    expect(STANDING_RULES).toHaveLength(MAX_STANDING_RULES);
  });

  it("is the same in the computer's block and the guide's copy block", () => {
    expect(guideBlock()).toContain(STANDING_RULES[0]);
    expect(flat(guide)).toContain(flat(STANDING_RULES[0] ?? ""));
  });

  it("has a version entry that says what a project does", () => {
    const entry = GUIDE_CHANGES.find((change) => change.version === 6);
    expect(entry?.version).toBe(6);
    expect(entry?.summary).toMatch(/Thread title:/);
    expect(entry?.projectDoes).toMatch(/replace the (rules|block)/i);
  });
});

describe("Starting a thread, for a thread with no instructions", () => {
  it("says the title must begin with the role and the office reads it only when it can ask the app", () => {
    const body = flat(sectionOf("Starting a thread"));
    expect(body).toMatch(/Thread title:/);
    expect(body).toMatch(/no place for/i);
    expect(body).toMatch(/can read it from the app/i);
  });
});
