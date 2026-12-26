import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideBlock } from "./block.ts";
import { rulesToPaste } from "../connections/rows.ts";
import { MAX_STANDING_RULES } from "./lean-habits.ts";
import { STANDING_RULES } from "./rules.ts";
import { GUIDE_CHANGES, GUIDE_VERSION } from "./version.ts";

/*
 * The guide's Technical standards: one pointer line in the shared rules, a short section in the guide, and one line in
 * four teammates' definitions. The format itself lives only in the guide, so these tests check the places that point to it.
 */

const read = (path: string): string => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const guide = read("docs/working-with-parks-and-recs.md");
const flat = (text: string): string => text.replace(/\s+/g, " ");

const POINTER =
  "Follow the Technical standards section of the Parks & Recs guide: Conventional Commits for commit messages and pull request titles, branches named `<type>/<topic>` (for example `feat/...`, `fix/...`, `docs/...`), plus the other standards listed there. A session running on the owner's own computer is local even when the app names a branch for it, so it creates its own `<type>/<topic>` branch instead of reusing the app's name; only a cloud thread keeps the name the app gave it. If your project already has its own conventions, tell the owner about each difference instead of overwriting; never change them silently.";
const JOINED_GREEN =
  "Report to the owner only once checks have passed on the current head and the pull request merges cleanly. If the owner says a pull request is already green, re-check at once and answer; never rely on an earlier status, and never ask the owner to check whether checks are green.";

const sectionOf = (heading: string): string =>
  guide.split(/^## /m).find((part) => part.startsWith(`${heading}\n`)) ?? "";
const technical = (): string => sectionOf("Technical standards");

describe("the pointer line", () => {
  it("is in the shared rules in the agreed words", () => {
    expect(STANDING_RULES).toContain(POINTER);
  });

  it("is the one place the rules mention the format; the detail stays in the guide", () => {
    expect(STANDING_RULES.filter((rule) => /Conventional Commits/.test(rule))).toEqual([POINTER]);
  });
});

describe("green checks stay covered", () => {
  it("is one joined line that keeps every clause, and the two old lines are gone", () => {
    expect(STANDING_RULES).toContain(JOINED_GREEN);
    expect(STANDING_RULES).not.toContain("Never ask the owner to check whether checks are green.");
    expect(STANDING_RULES).not.toContain(
      "If the owner says a pull request is already green, re-check at once and answer; never rely on an earlier status.",
    );
  });

  it("leaves the list at exactly 18 lines, under the cap", () => {
    expect(STANDING_RULES).toHaveLength(18);
    expect(STANDING_RULES.length).toBeLessThanOrEqual(MAX_STANDING_RULES);
  });
});

describe("every copy matches", () => {
  it("the copy-this block and the guide's copy block hold the pointer and the joined line", () => {
    const lines = guideBlock().split("\n");
    const inGuide = guide.split("\n");
    for (const line of [POINTER, JOINED_GREEN]) {
      expect(lines).toContain(line);
      expect(inGuide).toContain(line);
    }
  });
});

describe("the branch rule", () => {
  it("the pointer line holds the local definition and the cloud exception", () => {
    expect(POINTER).toMatch(/local even when the app names a branch for it/);
    expect(POINTER).toMatch(/only a cloud thread keeps the name the app gave it/);
  });

  it("the computer's block, the Connections text, the guide's copy block and the guide all hold the line", () => {
    expect(rulesToPaste().split("\n")).toContain(POINTER);
    expect(guideBlock().split("\n")).toContain(POINTER);
    expect(guide.split("\n")).toContain(POINTER);
  });

  it("the guide's Starting a thread section states the branch rule once, with the local definition", () => {
    const text = flat(sectionOf("Starting a thread"));
    const statements = text.split(/(?<=\.)\s+|\s+- /).filter((part) => /branch/i.test(part));
    expect(text).toMatch(/Name branches `<type>\/<topic>`/);
    expect(text).toMatch(
      /running on the owner's own computer.*local even when the app names a branch for it/i,
    );
    expect(text).toMatch(/only a cloud thread keeps the name the app gave it/i);
    expect(text.match(/Name branches/g)).toHaveLength(1);
    expect(text).not.toMatch(/Local sessions follow the `<type>\/<topic>` rule above/);
    expect(statements.length).toBeGreaterThan(0);
  });

  it("the Technical standards list still points to the one rule, not a second wording", () => {
    const line = technical()
      .split("\n")
      .find((l) => l.startsWith("- ") && /branch/i.test(l));
    expect(line).toContain("(#starting-a-thread)");
    expect(technical()).not.toMatch(/local even when the app names a branch/i);
  });
});

describe("the version", () => {
  it("the change list for version 9 names the branch rule for local sessions", () => {
    const entry = GUIDE_CHANGES.find((change) => change.version === 9);
    expect(entry?.summary).toMatch(/local sessions/i);
    expect(entry?.summary).toMatch(/<type>\/<topic>/);
    expect(entry?.projectDoes).toMatch(/replace the rules/i);
  });

  it("the change list for version 3 names the Technical standards section", () => {
    const entry = GUIDE_CHANGES.find((change) => change.version === 3);
    expect(entry?.summary).toMatch(/Technical standards/);
    expect(entry?.projectDoes).toMatch(/replace the rules/i);
  });

  it("shows the same number at the top of the guide and in the copy block's first line", () => {
    expect(guide.split("\n")).toContain(`Guide version: ${GUIDE_VERSION}`);
    expect(guide).toContain(`Parks & Recs guide, version ${GUIDE_VERSION}  (`);
  });
});

describe("the Technical standards section", () => {
  it("exists, after the Pull requests section", () => {
    const found = [...guide.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    expect(found).toContain("Technical standards");
    expect(found.indexOf("Technical standards")).toBeGreaterThan(found.indexOf("Pull requests"));
  });

  it("gives the form, the nine types and one example with a scope and one without", () => {
    const text = technical();
    expect(text).toContain("type(scope): summary");
    expect(flat(text)).toMatch(/scope is optional/i);
    expect(flat(text)).toMatch(/imperative/i);
    expect(text).toMatch(/72 characters/);
    for (const type of ["feat", "fix", "docs", "refactor", "perf", "test", "build", "ci", "chore"]) {
      expect(text, `missing type ${type}`).toContain(`\`${type}\``);
    }
    expect(text).toMatch(/^\s*(`|- `)?(feat|fix|docs|refactor|perf|test|build|ci|chore)\([\w-]+\): .+/m);
    expect(text).toMatch(/^\s*(`|- `)?(feat|fix|docs|refactor|perf|test|build|ci|chore): .+/m);
  });

  it("gives pull request titles the same form as a commit message", () => {
    expect(flat(technical())).toMatch(/pull request title.*same form as a commit message/i);
  });

  it("marks a breaking change with ! and an explanation in the body", () => {
    const text = flat(technical());
    expect(text).toMatch(/"!"/);
    expect(text).toMatch(/message body/i);
  });

  it("lists branch names, tests first, small pull requests and checks before ready, one line each, linked", () => {
    const text = technical();
    for (const topic of [/branch/i, /tests? first/i, /small pull requests/i, /checks .*before .*ready/i]) {
      const line = text.split("\n").find((l) => l.startsWith("- ") && topic.test(l));
      expect(line, `missing line for ${topic}`).toBeDefined();
      expect(line).toMatch(/\]\(#[\w-]+\)/);
    }
    expect(flat(text)).toMatch(/owner can add .* later/i);
  });

  it("says differences are conflicts in the adoption report, kept ones are recorded, and old history stays", () => {
    const text = flat(technical());
    expect(text).toMatch(/difference.*conflicts/i);
    expect(text).toContain("Differences kept on purpose");
    expect(text).toMatch(/new commits and pull requests only/i);
    expect(text).toMatch(/never rewrite/i);
    expect(text).toMatch(/no convention.*recommend.*sign-off/i);
    expect(text).toMatch(/cloud/i);
  });

  it("is also named in 'Already have instructions?' so differences go through the same report", () => {
    const adopting = flat(sectionOf("Already have instructions?"));
    expect(adopting).toContain("Technical standards");
    expect(adopting).toContain("Differences kept on purpose");
  });
});

describe("the teammates carry the convention", () => {
  const folder = "team/agents/";
  const names = readdirSync(new URL(`../../../../${folder}`, import.meta.url));
  const LINE =
    "Use the project's own commit and pull request title convention if it has one. If it has none, follow the Technical standards section of the Parks & Recs guide (Conventional Commits). Report each difference to the owner; never rewrite the project's way.";
  const REVIEW = "Check that titles and commit messages follow the convention in force.";

  it.each(["spec-writer.md", "builder.md", "reviewer.md", "release-keeper.md"])(
    "%s holds the line",
    (name) => {
      expect(names).toContain(name);
      expect(read(folder + name).split("\n")).toContain(LINE);
    },
  );

  it("the reviewer also checks titles and commit messages", () => {
    expect(read(`${folder}reviewer.md`)).toContain(REVIEW);
  });

  it.each(["qa-tester.md", "ux-designer.md"])("%s holds no line", (name) => {
    expect(read(folder + name)).not.toContain("Technical standards");
  });

  it("only the reviewer holds the title check", () => {
    for (const name of names) {
      if (name !== "reviewer.md") expect(read(folder + name)).not.toContain(REVIEW);
    }
  });
});
