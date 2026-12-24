import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STANDING_RULES } from "./rules.ts";
import { GUIDE_CHANGES, GUIDE_VERSION } from "./version.ts";

/*
 * Guide version 8: the `Project:` value is the project's own name as the owner knows it, never an abbreviation, a
 * command line tool's name or a repository nickname. Why: a stated name is used for work with no repository, so a
 * tool's short name there makes a second, unknown project appear in the office.
 */
const guide = readFileSync(
  new URL("../../../../docs/working-with-parks-and-recs.md", import.meta.url),
  "utf8",
);
const firstRule = STANDING_RULES[0] ?? "";

describe("the exact project name rule (guide version 8)", () => {
  it("tells a thread to state the project's own name, never an abbreviation, tool name or nickname", () => {
    expect(firstRule).toMatch(/project's own name as the owner knows it/);
    expect(firstRule).toMatch(/never an abbreviation, a command line tool's name or a repository nickname/);
  });

  it("applies to the bracketed title name too, and shows where the project writes its name once", () => {
    expect(firstRule).toMatch(/end with the same name in square brackets/);
    expect(firstRule).toMatch(/written once in your instructions/);
  });

  it("raises the version to at least 8 with a change entry that says what a project does", () => {
    expect(GUIDE_VERSION).toBeGreaterThanOrEqual(8);
    const entry = GUIDE_CHANGES.find((change) => change.version === 8);
    expect(entry?.summary).toMatch(/own name/i);
    expect(entry?.projectDoes).toMatch(/own name once/i);
  });

  it("is told in the guide's changelog and in its project name section", () => {
    expect(guide).toMatch(/^### Version 8$/m);
    expect(guide).toMatch(/never an abbreviation, a command line tool's name or a repository nickname/);
  });
});
