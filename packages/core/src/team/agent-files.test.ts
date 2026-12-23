import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The agent definition files in `team/agents/` all share one "Spec-driven flow (any project)" section, so
 * every teammate finds out which spec framework a project uses before it works. These checks keep the six
 * copies identical and keep the descriptions from claiming OpenSpec is the only framework.
 */
const folder = new URL("../../../../team/agents/", import.meta.url);
const files = readdirSync(folder).filter((name) => name.endsWith(".md"));
const read = (name: string): string => readFileSync(new URL(name, folder), "utf8");

const sectionOf = (text: string): string | undefined =>
  /^## Spec-driven flow \(any project\)\n[\s\S]*?(?=^## )/m.exec(text)?.[0];

const description = (text: string): string => /^description: (.*)$/m.exec(text)?.[1] ?? "";

describe("the shared spec-driven flow in the agent files", () => {
  it("covers all eight agent files", () => {
    expect(files.sort()).toEqual([
      "builder.md",
      "generalist.md",
      "qa-tester.md",
      "quick-fix.md",
      "release-keeper.md",
      "reviewer.md",
      "spec-writer.md",
      "ux-designer.md",
    ]);
  });

  it("puts the section after the opening line and before 'Your job', in every file", () => {
    for (const name of files) {
      const text = read(name);
      const opening = text.indexOf("You work on whichever project needs you.");
      const section = text.indexOf("## Spec-driven flow (any project)");
      const job = text.indexOf("## Your job");
      expect(opening, name).toBeGreaterThan(-1);
      expect(section, name).toBeGreaterThan(opening);
      expect(job, name).toBeGreaterThan(section);
    }
  });

  it("is word for word the same in every file", () => {
    const sections = files.map((name) => sectionOf(read(name)));
    expect(sections.every((section) => section !== undefined)).toBe(true);
    expect(new Set(sections).size).toBe(1);
  });

  it("tells the teammate to follow the project's own framework, and to ask when there is none", () => {
    const section = sectionOf(read("builder.md")) ?? "";
    for (const part of [
      "AGENTS.md",
      "openspec/",
      "TEMPLATE.md",
      ".specify/",
      "wait for the owner's approval",
    ])
      expect(section).toContain(part);
    expect(section).toContain("Your role and its limits do not change.");
  });

  it("describes the four spec-related roles without naming only OpenSpec", () => {
    for (const name of ["builder.md", "release-keeper.md", "reviewer.md", "spec-writer.md"])
      expect(description(read(name)), name).toMatch(/project's own|whatever spec framework/);
    for (const name of ["builder.md", "release-keeper.md", "reviewer.md", "spec-writer.md"])
      expect(description(read(name)), name).not.toMatch(/\b(?:an?|its) OpenSpec (?:change|spec)/);
  });
});
