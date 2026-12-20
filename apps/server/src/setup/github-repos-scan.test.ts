import { describe, expect, it } from "vitest";
import { fakeSystem } from "../test-support/fake-setup-system.ts";
import { githubReposScan } from "./github-repos-scan.ts";
import type { LocalFolders } from "./local-repos.ts";

const ENV = "/home/me/.parks-and-recs/office.env";
const BASE = `OFFICE_TOKEN=${"t".repeat(43)}\nGITHUB_READ_TOKEN=github_pat_secret\n`;
const ORIGIN = "git@github.com:me/office.git";
const config = (url: string) => `[remote "origin"]\n\turl = ${url}\n`;

const TREE = new Map<string, string[]>(
  Object.entries({
    "/home/me/dev": ["office", "hub", "tools"],
    "/data/code": ["extra"],
  }),
);
const FILES = new Map<string, string>(
  Object.entries({
    "/home/me/dev/office/.git/config": config(ORIGIN),
    "/home/me/dev/hub/.git/config": config("https://github.com/acme/hub.git"),
    "/home/me/dev/tools/.git/config": config("git@github.com:acme/tools.git"),
    "/data/code/extra/.git/config": config("git@github.com:me/extra.git"),
  }),
);
const folders: LocalFolders = {
  subfolders: (p) => TREE.get(p) ?? [],
  readFile: (p) => FILES.get(p),
};

const run = async (args: string[], answers: string[], env = BASE) => {
  const fake = fakeSystem({ files: { [ENV]: env }, answers });
  const outcome = await githubReposScan(fake.system, folders, args, ORIGIN);
  return {
    fake,
    outcome,
    saved: fake.files.get(ENV) ?? "",
    text: [...fake.shown, ...outcome.lines].join("\n"),
  };
};

describe("office:github-repos scan", () => {
  it("looks in ~/dev by default, skips this clone's own repository, and shows what it found", async () => {
    const { text, fake } = await run([], ["n"]);
    expect(text).toContain("acme/hub");
    expect(text).toContain("acme/tools");
    expect(text).not.toContain("me/office");
    expect(fake.questions).toHaveLength(1);
  });

  it("saves the repositories privately only after you say yes, leaving every other line alone", async () => {
    const { saved, fake, outcome } = await run(["scan"], ["y"]);
    expect(saved).toBe(`${BASE}GITHUB_REPOS=acme/hub,acme/tools\n`);
    expect(fake.modes.get(ENV)).toBe(0o600);
    expect(outcome.ok).toBe(true);
    expect(outcome.lines.join("\n")).toContain("npm run office:restart");
  });

  it("saves nothing when you say no, or just press enter", async () => {
    for (const answer of ["n", "", "maybe"]) {
      const { saved, outcome } = await run([], [answer]);
      expect(saved).toBe(BASE);
      expect(outcome.ok).toBe(true);
    }
  });

  it("skips what is already listed", async () => {
    const { saved, text } = await run([], ["y"], `${BASE}GITHUB_REPOS=Acme/Hub\n`);
    expect(saved).toBe(`${BASE}GITHUB_REPOS=Acme/Hub,acme/tools\n`);
    expect(text).not.toMatch(/acme\/hub {2}/);
  });

  it("takes another folder with --root, and ~ for your home folder", async () => {
    const { saved } = await run(["--root", "/data/code", "--root=~/dev"], ["y"]);
    expect(saved).toContain("GITHUB_REPOS=me/extra,acme/hub,acme/tools\n");
  });

  it("asks for a full folder path when the folder is not one", async () => {
    const { outcome, saved, fake } = await run(["--root", "../elsewhere"], []);
    expect(outcome.ok).toBe(false);
    expect(outcome.lines.join("\n")).toContain("full path");
    expect(saved).toBe(BASE);
    expect(fake.questions).toHaveLength(0);
  });

  it("says so, and asks nothing, when there is nothing new", async () => {
    const { text, fake, saved } = await run(["--root", "/empty"], []);
    expect(text).toContain("No new repositories");
    expect(fake.questions).toHaveLength(0);
    expect(saved).toBe(BASE);
  });

  it("never prints the read token, and points at the token steps when there is none", async () => {
    const { text } = await run([], ["y"]);
    expect(text).not.toContain("github_pat_secret");
    const none = await run([], ["y"], `OFFICE_TOKEN=${"t".repeat(43)}\n`);
    expect(none.text).toContain("docs/github-read-token.md");
  });

  it("refuses an option it does not know, changing nothing", async () => {
    const { outcome, saved } = await run(["--wat"], []);
    expect(outcome.ok).toBe(false);
    expect(saved).toBe(BASE);
  });
});
