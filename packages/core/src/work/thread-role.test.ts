import { describe, expect, it } from "vitest";
import {
  roleKeyOfTag,
  roleOfKey,
  roleOfTitle,
  ROLE_NAMES,
  ROLE_TAGS,
  titleWithoutRole,
} from "./thread-role.ts";

describe("roleOfTitle", () => {
  it.each([
    ["Spec writer: Plan the refunds", "spec-writer"],
    ["UX designer: Prototype the card", "ux-designer"],
    ["Builder: Fix export", "builder"],
    ["Quick fix: typo on the Team panel", "builder"],
    ["Reviewer: Review the pull request", "reviewer"],
    ["QA tester: Check the board", "qa-tester"],
    ["Release keeper: Publish v0.4", "release-keeper"],
    ["Generalist: Look into the slow start", "generalist"],
    ["Coordinator: Run the feature pipeline", "generalist"],
  ])("reads %s as %s", (title, skill) => {
    expect(roleOfTitle(title)?.skill).toBe(skill);
  });

  it("reads coordinator role key identically to generalist", () => {
    expect(roleOfKey("coordinator")).toEqual({ skill: "generalist" });
    expect(roleKeyOfTag("Coordinator")).toBe("coordinator");
    expect(titleWithoutRole("Coordinator: Ship hire cards")).toBe("Ship hire cards");
  });

  it("marks a quick fix as quick, and nothing else", () => {
    expect(roleOfTitle("Quick fix: typo")).toEqual({ skill: "builder", quick: true });
    expect(roleOfTitle("Builder: Fix export")).toEqual({ skill: "builder" });
  });

  it("ignores capitals, spaces and extra spaces around the colon", () => {
    expect(roleOfTitle("  builder :  fix")?.skill).toBe("builder");
    expect(roleOfTitle("QA TESTER: x")?.skill).toBe("qa-tester");
  });

  it("gives no role for no tag, an unknown word, a tag that is not first, or no title", () => {
    for (const title of [
      "Fix the export",
      "Plumber: fix",
      "Please, Builder: fix",
      "Builder fix",
      "",
      undefined,
    ])
      expect(roleOfTitle(title)).toBeUndefined();
  });

  it("does not guess from a verb (the old title-verb idea is dropped)", () => {
    expect(roleOfTitle("Find why Sam shows Opus")).toBeUndefined();
    expect(roleOfTitle("Write a spec")).toBeUndefined();
  });

  it("lists exactly nine tags", () => {
    expect([...ROLE_TAGS.keys()].sort()).toEqual(
      [
        "builder",
        "coordinator",
        "generalist",
        "qa tester",
        "quick fix",
        "release keeper",
        "reviewer",
        "spec writer",
        "ux designer",
      ].sort(),
    );
  });
});

describe("role names for screens", () => {
  it("has a plain name for every role a tag can name", () => {
    for (const { skill } of ROLE_TAGS.values()) expect(ROLE_NAMES.get(skill)).toBeDefined();
    expect(ROLE_NAMES.get("qa-tester")).toBe("QA tester");
    expect(ROLE_NAMES.get("ux-designer")).toBe("UX designer");
  });
});

describe("titleWithoutRole", () => {
  it("drops a leading role tag and keeps the rest of the title", () => {
    expect(titleWithoutRole("Builder: Fix export")).toBe("Fix export");
    expect(titleWithoutRole("  quick fix :  typo ")).toBe("typo");
    expect(titleWithoutRole("QA tester: Check the board")).toBe("Check the board");
  });

  it("leaves a title alone when its first word is not a role", () => {
    expect(titleWithoutRole("Fix: export")).toBe("Fix: export");
    expect(titleWithoutRole("Untitled thread")).toBe("Untitled thread");
    expect(titleWithoutRole(undefined)).toBeUndefined();
  });
});

describe("quick fix title tags", () => {
  it("reads the real example as the Builder on the quick track, keeping the title text", () => {
    const title = "Quick fix: Broken cover image on game card";
    expect(roleOfTitle(title)).toEqual({ skill: "builder", quick: true });
    expect(titleWithoutRole(title)).toBe("Broken cover image on game card");
  });

  it.each(["Quick-fix: typo", "Quickfix: typo", "QUICK FIX: typo", "quick-FIX : typo", "QuickFix: typo"])(
    "reads %s as a quick fix",
    (title) => {
      expect(roleOfTitle(title)).toEqual({ skill: "builder", quick: true });
      expect(titleWithoutRole(title)).toBe("typo");
    },
  );

  it("does not stretch to other words", () => {
    for (const title of ["Quick: typo", "Quick fixes: typo", "Quick-fix-it: typo", "Quick fix typo"])
      expect(roleOfTitle(title)).toBeUndefined();
  });
});

describe("roleKeyOfTag", () => {
  it("names the one table key for a tag in any spelling", () => {
    expect(roleKeyOfTag("Quick-fix")).toBe("quick fix");
    expect(roleKeyOfTag(" quickfix ")).toBe("quick fix");
    expect(roleKeyOfTag("QA  Tester")).toBe("qa tester");
    expect(roleKeyOfTag("Spec-writer")).toBe("spec writer");
  });

  it("gives nothing for a word outside the table", () => {
    expect(roleKeyOfTag("Janitor")).toBeUndefined();
    expect(roleKeyOfTag("")).toBeUndefined();
  });
});
