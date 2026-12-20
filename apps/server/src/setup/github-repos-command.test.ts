import { describe, expect, it } from "vitest";
import { fakeSystem } from "../test-support/fake-setup-system.ts";
import { githubReposCommand } from "./github-repos-command.ts";

const ENV = "/home/me/.parks-and-recs/office.env";
const BASE = `OFFICE_TOKEN=${"t".repeat(43)}\nGITHUB_READ_TOKEN=github_pat_secret\n`;
const ORIGIN = "git@github.com:me/office.git";

const run = (args: string[], env = BASE) => {
  const fake = fakeSystem({ files: { [ENV]: env } });
  const outcome = githubReposCommand(fake.system, args, ORIGIN);
  return { fake, outcome, saved: fake.files.get(ENV) ?? "" };
};

describe("office:github-repos", () => {
  it("adds a repository to office.env privately, leaving every other line alone", () => {
    const { fake, outcome, saved } = run(["add", "acme/hub"]);
    expect(outcome.ok).toBe(true);
    expect(saved).toBe(`${BASE}GITHUB_REPOS=acme/hub\n`);
    expect(fake.modes.get(ENV)).toBe(0o600);
    expect(outcome.lines.join("\n")).toContain("npm run office:restart");
  });

  it("takes a GitHub address as well as owner/name, and several at once, each only once", () => {
    const { saved } = run(["add", "https://github.com/acme/hub.git", "acme/hub", "x/y"]);
    expect(saved).toContain("GITHUB_REPOS=acme/hub,x/y\n");
  });

  it("changes nothing and says why when a name is not a repository", () => {
    const { outcome, saved } = run(["add", "acme/hub", "../etc/passwd"]);
    expect(outcome.ok).toBe(false);
    expect(outcome.lines.join("\n")).toContain("../etc/passwd");
    expect(saved).toBe(BASE);
  });

  it("says this clone's own repository is already read, and does not list it again", () => {
    const { outcome, saved } = run(["add", "me/office"]);
    expect(outcome.ok).toBe(true);
    expect(outcome.lines.join("\n")).toContain("already read");
    expect(saved).toBe(BASE);
  });

  it("removes one", () => {
    const { saved } = run(["remove", "acme/hub"], `${BASE}GITHUB_REPOS=acme/hub,x/y\n`);
    expect(saved).toContain("GITHUB_REPOS=x/y\n");
  });

  it("lists what is read and where each came from, with no token shown", () => {
    const { outcome } = run(["list"], `${BASE}GITHUB_REPOS=acme/hub\n`);
    const text = outcome.lines.join("\n");
    expect(text).toContain("me/office (this clone)");
    expect(text).toContain("acme/hub (added on this computer)");
    expect(text).not.toContain("github_pat_secret");
  });

  it("tells you to make the read token when there is none", () => {
    const { outcome } = run(["add", "acme/hub"], `OFFICE_TOKEN=${"t".repeat(43)}\n`);
    expect(outcome.lines.join("\n")).toContain("docs/github-read-token.md");
  });

  it("shows usage for anything else", () => {
    const { outcome } = run(["wat"]);
    expect(outcome.ok).toBe(false);
    expect(outcome.lines.join("\n")).toContain("Usage:");
  });
});
