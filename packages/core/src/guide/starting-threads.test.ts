import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideBlock } from "./block.ts";
import { LEAN_HABITS, MAX_STANDING_RULES } from "./lean-habits.ts";
import { STANDING_RULES } from "./rules.ts";
import { GUIDE_CHANGES, GUIDE_VERSION } from "./version.ts";

/*
 * Change `clarify-guide-starting-threads`: how to start a thread, the project's name, and the owner's default model.
 * The words of the two shared rules are fixed here; the guide page holds the detail.
 */

const read = (path: string): string => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const guide = read("docs/working-with-parks-and-recs.md");
const flat = (text: string): string => text.replace(/\s+/g, " ");
const sectionOf = (heading: string): string =>
  guide.split(/^## /m).find((part) => part.startsWith(`${heading}\n`)) ?? "";

const ROLES = [
  "Spec writer",
  "UX designer",
  "Builder",
  "Quick fix",
  "Reviewer",
  "QA tester",
  "Release keeper",
  "Generalist",
];

const START_RULE =
  "Start every thread with its role. Begin its title with the role and a colon (`Spec writer`, `UX designer`, `Builder`, `Quick fix`, `Reviewer`, `QA tester`, `Release keeper` or `Generalist`, which is the answer when no other fits), for example `Builder: Fix export`, and put the three lines `Role: <role>`, `Feature: <topic or none>` and `Project: <project name>` at the very top of the instructions you write for it, and also put the line `Thread title: \"<the title>\"` beside them. The project name is the project's own name as the owner knows it, written once in your instructions, never an abbreviation, a command line tool's name or a repository nickname. A thread started straight from the owner's message has no instructions to write, so its title must carry the role and end with the same name in square brackets, for example `Builder: Fix export [Next game]`.";
const MODEL_RULE =
  "Run every thread on the default model named on the `Default model:` line (if it says none, ask the owner once and record the answer there). Use a lighter model for routine edits, lookups and writing, and a stronger one only for design, review and risky work, and only with the owner's approval; never switch model silently.";

describe("the first shared rule", () => {
  it("is the agreed words, first in the list", () => {
    expect(STANDING_RULES[0]).toBe(START_RULE);
  });

  it("names all eight roles, Generalist as the fallback, and the title for owner-started threads", () => {
    for (const role of ROLES) expect(STANDING_RULES[0]).toContain(`\`${role}\``);
    expect(STANDING_RULES[0]).toMatch(/answer when no other fits/);
    expect(STANDING_RULES[0]).toMatch(/title must carry the role/);
    expect(STANDING_RULES[0]).toMatch(/`Project: <project name>`/);
    expect(STANDING_RULES[0]).toMatch(/\[Next game\]/);
  });

  it("leaves the list at its cap", () => {
    expect(STANDING_RULES).toHaveLength(18);
    expect(STANDING_RULES.length).toBeLessThanOrEqual(MAX_STANDING_RULES);
  });
});

describe("the model rule", () => {
  it("replaces the old model habit in place, in the agreed words", () => {
    expect(LEAN_HABITS[1]).toBe(MODEL_RULE);
    expect(STANDING_RULES).toContain(MODEL_RULE);
    expect(STANDING_RULES.filter((rule) => /model/i.test(rule))).toEqual([MODEL_RULE]);
  });
});

describe("the Default model line", () => {
  it("ends the block, after the differences line, and says none until the owner chooses", () => {
    const lines = guideBlock().split("\n");
    expect(lines.at(-2)).toBe("Differences kept on purpose by this project: none");
    expect(lines.at(-1)).toBe("Default model: none");
  });

  it("carries the owner's choice", () => {
    expect(guideBlock("none", "Sonnet 5.5").split("\n").at(-1)).toBe("Default model: Sonnet 5.5");
  });

  it("is in the guide's copy block, outside the rules list", () => {
    expect(guide.split("\n")).toContain("Default model: none");
  });
});

describe("the version", () => {
  it("is at least 5, with a version 5 an entry that names the Project line and the title brackets", () => {
    expect(GUIDE_VERSION).toBeGreaterThanOrEqual(5);
    const entry = GUIDE_CHANGES.find((change) => change.version === 5);
    expect(entry?.version).toBe(5);
    expect(entry?.summary).toMatch(/Project line/);
    expect(entry?.summary).toMatch(/square brackets/i);
    expect(entry?.projectDoes).toMatch(/replace the (rules|block)/i);
  });

  it("shows at the top of the guide and in its copy block", () => {
    expect(guide.split("\n")).toContain(`Guide version: ${GUIDE_VERSION}`);
    expect(guide).toContain(`Parks & Recs guide, version ${GUIDE_VERSION}  (`);
  });
});

describe("Starting a thread in the guide", () => {
  const text = (): string => sectionOf("Starting a thread");

  it("has a row for each of the eight roles", () => {
    const rows = text()
      .split("\n")
      .filter((line) => line.startsWith("|"));
    for (const role of ROLES)
      expect(
        rows.some((row) => row.includes(`\`${role}\``)),
        role,
      ).toBe(true);
  });

  it("says why both the title tag and the two lines are used", () => {
    const body = flat(text());
    expect(body).toMatch(/title tag/i);
    expect(body).toMatch(/still reads the role from the one/i);
    expect(body).toMatch(/neither is seated as a Generalist.*not chosen/i);
    expect(body).toMatch(/owner's own message.*title/i);
  });
});

describe("Your project's name", () => {
  it("exists and says Other work, the Projects tab and the name limits", () => {
    const body = flat(sectionOf("Your project's name"));
    expect(body).toMatch(/repository/i);
    expect(body).toContain("Other work");
    expect(body).toContain("Projects tab");
    expect(body).toMatch(/40 characters/);
    expect(body).toMatch(/unique/i);
  });

  it("explains the Project line, the title brackets and that a repository name is never replaced", () => {
    const body = flat(sectionOf("Your project's name"));
    expect(body).toContain("`Project: <project name>`");
    expect(body).toMatch(/square brackets/i);
    expect(body).toMatch(/repository.*never replaced|never replaced.*repository/i);
  });
});

describe("Your default model", () => {
  it("exists and says each owner chooses, where it is recorded and what agents do", () => {
    const body = flat(sectionOf("Your default model"));
    expect(body).toContain("Default model:");
    expect(body).toMatch(/each owner sets their own|example/i);
    expect(body).toContain("Sonnet 5.5");
    expect(body).toMatch(/lighter model/i);
    expect(body).toMatch(/approval/i);
    expect(body).toMatch(/ask the owner once/i);
  });
});

describe("other places in step", () => {
  it("the explanation page quotes the model rule", () => {
    expect(read("docs/lean-token-use.md")).toContain(MODEL_RULE);
  });
});
