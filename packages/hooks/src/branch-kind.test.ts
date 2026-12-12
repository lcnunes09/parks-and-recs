import { describe, expect, it } from "vitest";
import {
  branchNameFor,
  featureFor,
  featureOfBranch,
  kindFor,
  kindOfBranch,
  type BranchReader,
} from "./branch-kind.ts";

describe("kindOfBranch", () => {
  it.each([
    ["fix/late-event-rewind", "fix"],
    ["spec/add-ci-cd-pipeline", "spec"],
    ["feat/agent-state-events", "feat"],
    ["docs/development-practices", "docs"],
    ["release/v0.8.0", "release"],
  ])("reads the kind from %s", (branch, kind) => {
    expect(kindOfBranch(branch)).toBe(kind);
  });

  it.each([
    "claude/project-thread-2myk4g",
    "main",
    "fixing/x",
    "Fix/x",
    "fix",
    "fix-things/x",
    "",
    undefined,
  ])("sends nothing for %s", (branch) => {
    expect(kindOfBranch(branch)).toBeUndefined();
  });
});

describe("kindFor", () => {
  const reader = (
    branches: Record<string, string>,
    children: Record<string, string[]> = {},
  ): BranchReader => ({
    branchAt: (folder) => new Map(Object.entries(branches)).get(folder),
    reposInside: (folder) => new Map(Object.entries(children)).get(folder) ?? [],
  });

  it("reads the branch of the folder the session works in", () => {
    expect(kindFor("/work/app", reader({ "/work/app": "fix/export-button" }))).toBe("fix");
  });

  it("looks in the one repository inside a folder that is not a repository (project threads)", () => {
    const read = reader({ "/work/app": "spec/new-thing" }, { "/work": ["/work/app"] });
    expect(kindFor("/work", read)).toBe("spec");
  });

  it("sends nothing when the folder holds several repositories (it cannot tell which)", () => {
    const read = reader({ "/a": "fix/x", "/b": "spec/y" }, { "/work": ["/a", "/b"] });
    expect(kindFor("/work", read)).toBeUndefined();
  });

  it("sends nothing when there is no git, or the branch has another name", () => {
    expect(kindFor("/nowhere", reader({}))).toBeUndefined();
    expect(kindFor("/work/app", reader({ "/work/app": "claude/abc" }))).toBeUndefined();
  });
});

describe("featureOfBranch (work-pipeline)", () => {
  it.each([
    ["spec/show-questions-in-needs-you", "show-questions-in-needs-you"],
    ["feat/show-questions-in-needs-you", "show-questions-in-needs-you"],
    ["fix/safari-export", "safari-export"],
  ])("reads the topic of %s", (branch, feature) => {
    expect(featureOfBranch(branch)).toBe(feature);
  });

  it.each([
    "claude/project-thread-2myk4g",
    "main",
    "fix/has space",
    "fix/Upper",
    "fix/a/b",
    "release/v0.8.0",
    `fix/${"x".repeat(61)}`,
    "fix/",
    "fix",
    undefined,
  ])("sends nothing for %s", (branch) => {
    expect(featureOfBranch(branch)).toBeUndefined();
  });

  it("is found where the kind is found", () => {
    const reader: BranchReader = {
      branchAt: (folder) => (folder === "/work/app" ? "spec/new-thing" : undefined),
      reposInside: (folder) => (folder === "/work" ? ["/work/app"] : []),
    };
    expect(featureFor("/work", reader)).toBe("new-thing");
    expect(featureFor("/nowhere", reader)).toBeUndefined();
  });
});

describe("branchNameFor (fix-thread-names-and-status)", () => {
  const at = (branches: Record<string, string>, inside: string[] = []): BranchReader => ({
    branchAt: (folder) => new Map(Object.entries(branches)).get(folder),
    reposInside: () => inside,
  });

  it("reads the branch of the folder, even one with no known kind", () => {
    expect(branchNameFor("/w", at({ "/w": "claude/project-thread-0p5qwz" }))).toBe(
      "claude/project-thread-0p5qwz",
    );
  });

  it("reads the single repository inside a folder that is not one", () => {
    expect(branchNameFor("/w", at({ "/w/app": "feat/x" }, ["/w/app"]))).toBe("feat/x");
  });

  it("sends nothing for several repositories, no git, or a name of an odd shape", () => {
    expect(branchNameFor("/w", at({}, ["/w/a", "/w/b"]))).toBeUndefined();
    expect(branchNameFor("/w", at({}))).toBeUndefined();
    expect(branchNameFor("/w", at({ "/w": "has space;rm" }))).toBeUndefined();
  });
});
