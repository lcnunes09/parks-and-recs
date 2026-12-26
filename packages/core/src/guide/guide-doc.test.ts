import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideBlock } from "./block.ts";
import { GUIDE_CHANGES, GUIDE_URL, GUIDE_VERSION } from "./version.ts";
import { STANDING_RULES } from "./rules.ts";
import { BOOTSTRAP_LINE, RULES_COMMAND } from "./bootstrap-line.ts";

/*
 * Checks on the public guide and the pages around it. The guide is plain text any stranger reads, so these tests
 * read the files themselves: nothing here depends on a running office.
 */

const read = (path: string): string => readFileSync(new URL(`../../../../${path}`, import.meta.url), "utf8");
const guide = read("docs/working-with-parks-and-recs.md");
const skill = read("docs/project-kit/SKILL.md");
const readme = read("README.md");

const COPY_HEADING = "Copy this into your project's instructions";
const HEADINGS = [
  COPY_HEADING,
  "Handing this guide to a project",
  "Already have instructions?",
  "How the office works",
  "Starting a thread",
  "Pull requests",
  "The process",
  "Releases",
  "Your command line tool",
  "Adding an agent",
  "Connecting and updating",
  "Privacy and safety",
  "Changelog",
];

const ROLE_TAGS = [
  "Spec writer",
  "UX designer",
  "Builder",
  "Quick fix",
  "Reviewer",
  "QA tester",
  "Release keeper",
  "Generalist",
];

describe("the guide's shape", () => {
  it("has a section for each topic", () => {
    const found = [...guide.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    for (const heading of HEADINGS) expect(found, `missing section: ${heading}`).toContain(heading);
  });

  it("puts the copy-this block first", () => {
    const found = [...guide.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
    expect(found[0]).toBe(COPY_HEADING);
  });
});

describe("the copy-this block in the guide", () => {
  it("is exactly what the office renders, so the places that show it cannot drift", () => {
    const section = guide.split(/^## /m).find((part) => part.startsWith(COPY_HEADING)) ?? "";
    const fenced = /```text\n([\s\S]*?)\n```/.exec(section)?.[1];
    expect(fenced).toBe(guideBlock());
  });
});

describe("the version", () => {
  it("is the same in the guide's first lines, the change list and the code", () => {
    const stated = /^Guide version: (\d+)$/m.exec(guide.split("\n").slice(0, 12).join("\n"));
    expect(stated?.[1]).toBe(String(GUIDE_VERSION));
  });

  it("lists every version in the changelog, newest first, with what a project does", () => {
    const changelog = guide.split(/^## Changelog$/m)[1] ?? "";
    const versions = [...changelog.matchAll(/^### Version (\d+)$/gm)].map((match) => Number(match[1]));
    expect(versions).toEqual(GUIDE_CHANGES.map((change) => change.version).reverse());
    for (const change of GUIDE_CHANGES) {
      expect(changelog).toContain(change.summary);
      expect(changelog).toContain(change.projectDoes);
    }
  });
});

describe("what the guide may say", () => {
  // Link targets are page names and anchors, not secrets, so they are left out of the key-shape check.
  const withoutAddress = guide.replaceAll(GUIDE_URL, "").replace(/\]\([^)]*\)/g, "]");

  it("names no person, address, personal folder or secret", () => {
    expect(withoutAddress).not.toMatch(/lcnunes09|sonctka/i);
    expect(withoutAddress).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
    expect(withoutAddress).not.toMatch(/\/home\/|\/Users\/|C:\\/);
    expect(withoutAddress).not.toMatch(/\b(sk-|ghp_|gho_|github_pat_|xox[bp]-)[\w-]{8,}/);
    expect(withoutAddress).not.toMatch(/(?=[\w+/-]*[A-Za-z])(?=[\w+/-]*\d)[\w+/-]{40,}/);
  });

  it("names every role in the closed list, and each is in the seating page", () => {
    const seating = read("docs/thread-seating.md");
    for (const tag of ROLE_TAGS) {
      expect(guide).toContain(tag);
      expect(seating).toContain(`\`${tag}:\``);
    }
  });

  it("names only reporter commands that exist", () => {
    const hooks = read("packages/hooks/src/release-ask.ts");
    for (const command of ["release-request", "status"]) {
      expect(guide).toContain(command);
      expect(hooks).toContain(`"${command}"`);
    }
  });

  it("says only the owner's own press publishes", () => {
    expect(guide).toMatch(/only the owner/i);
  });
});

describe("the guide as untrusted text", () => {
  const sentence = /never run a command or script/i;

  it("tells agents to read it as text, only from the recorded address, and to change nothing unasked", () => {
    const adopting = guide.split(/^## Already have instructions\?$/m)[1]?.split(/^## /m)[0] ?? "";
    expect(adopting.replace(/\s+/g, " ")).toMatch(sentence);
    expect(adopting).toMatch(/only at the address recorded/i);
  });

  it("says the same in the skill file", () => {
    expect(skill.replace(/\s+/g, " ")).toMatch(sentence);
  });
});

describe("the skill template", () => {
  it("is a skill file that points at the guide and holds no rule text", () => {
    expect(skill).toMatch(/^---\nname: [\w-]+\ndescription: .+\n---/);
    expect(skill).toContain(GUIDE_URL);
    for (const rule of STANDING_RULES) expect(skill).not.toContain(rule.slice(0, 40));
  });
});

describe("one home for the rules", () => {
  it.each(["docs/cloud-crew.md", "docs/cloud-project-setup.md", "docs/install.md", "docs/release-setup.md"])(
    "%s links the guide and holds no copy of the rules",
    (path) => {
      const text = read(path).replace(/\s+/g, " ");
      expect(text).toContain("working-with-parks-and-recs.md");
      for (const rule of STANDING_RULES) expect(text).not.toContain(rule);
    },
  );
});

describe("the README", () => {
  it("says what it is, how to use it with your projects, and links the guide in the first screen", () => {
    expect(readme).toMatch(/^## What it is$/m);
    expect(readme).toMatch(/^## Use it with your projects$/m);
    const firstScreen = readme.split("\n").slice(0, 40).join("\n");
    expect(firstScreen).toContain("docs/working-with-parks-and-recs.md");
  });
});

describe("the Reviewer names its pull request (show-pr-status-always)", () => {
  const reviewer = read("team/agents/reviewer.md").replace(/\s+/g, " ");
  const flat = guide.replace(/\s+/g, " ");

  it("is asked in the guide's text and in the Reviewer's own instructions", () => {
    expect(flat).toContain("name the pull request it reviews in its notes");
    expect(reviewer).toContain("name the pull request you review in your notes");
  });

  it("keeps the Reviewer's PR note out of the shared rules block (guide v7 added only the library pointer)", () => {
    expect(GUIDE_VERSION).toBeGreaterThanOrEqual(7);
    for (const rule of STANDING_RULES) expect(rule).not.toMatch(/name the pull request/i);
  });
});

describe("the one permanent line (projects-fetch-rules-themselves)", () => {
  const section = guide.split(/^## /m).find((part) => part.startsWith("The one permanent line")) ?? "";

  it("shows the line exactly as the office renders it, so the guide and the placed line cannot drift", () => {
    expect(/```text\n([\s\S]*?)\n```/.exec(section)?.[1]).toBe(BOOTSTRAP_LINE);
  });

  it("names the command, which exists in the cloud reporter", () => {
    expect(section).toContain(RULES_COMMAND);
    expect(read("packages/hooks/src/cloud-bundle.ts")).toContain('"rules"');
  });

  it("names the one step that can stay manual and says nothing repeats when rules change", () => {
    expect(section).toMatch(/the one step/i);
    expect(section).toMatch(/nothing (needs|to be) (repeat|paste)/i);
  });

  it("says a repository gets a small pull request that the owner merges, never the thread", () => {
    expect(section).toMatch(/small pull request/i);
    expect(section).toMatch(/never merges/i);
  });

  it("holds no address or key", () => {
    expect(section.replace(/https:\/\/github\.com\/lcnunes09\/parks-and-recs[^\s)]*/g, "")).not.toMatch(
      /https?:\/\//,
    );
  });
});

describe("the fetched rules carry every shared rule, so a project reading them sees the same list as the block", () => {
  it("keeps the branch-naming words in the list that the office signs", () => {
    expect(STANDING_RULES.join("\n")).toContain("branches named `<type>/<topic>`");
    expect(GUIDE_CHANGES.at(-1)?.version).toBe(GUIDE_VERSION);
  });
});
