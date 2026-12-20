import { describe, expect, it } from "vitest";
import {
  MAX_HEARD_REPOS,
  originUrlFromGitConfig,
  parseRepoList,
  parseRepoName,
  repoWithout,
  reposWith,
  resolveReadRepos,
  unreadRepos,
  withHeardRepos,
} from "./github-repos.ts";

describe("repository names", () => {
  it("accepts owner/name, and a github.com address or a trailing .git", () => {
    expect(parseRepoName("lcnunes09/parks-and-recs")).toBe("lcnunes09/parks-and-recs");
    expect(parseRepoName("https://github.com/Acme/hub.git")).toBe("Acme/hub");
    expect(parseRepoName("git@github.com:Acme/hub.git")).toBe("Acme/hub");
    expect(parseRepoName("  Acme/hub  ")).toBe("Acme/hub");
  });

  it("refuses anything that is not a plain owner/name", () => {
    for (const bad of [
      "",
      "hub",
      "a/b/c",
      "../etc/passwd",
      "a b/c",
      "https://evil.example/a/b",
      "-a/b",
      "a/..",
    ]) {
      expect(parseRepoName(bad)).toBeUndefined();
    }
  });

  it("reads a list written with commas or spaces and drops what is not a repository", () => {
    expect(parseRepoList("a/b, c/d  e/f,nope,a/b")).toEqual(["a/b", "c/d", "e/f"]);
    expect(parseRepoList("")).toEqual([]);
  });

  it("adds a repository once and removes one, keeping the rest in order", () => {
    expect(reposWith("a/b", "c/d")).toBe("a/b,c/d");
    expect(reposWith("a/b,c/d", "C/D")).toBe("a/b,c/d");
    expect(reposWith(undefined, "c/d")).toBe("c/d");
    expect(repoWithout("a/b,c/d", "a/b")).toBe("c/d");
    expect(repoWithout("a/b", "a/b")).toBe("");
  });
});

describe("which repositories the office reads", () => {
  it("always includes this clone's own repository, with no setting at all", () => {
    expect(resolveReadRepos({ originUrl: "git@github.com:lcnunes09/parks-and-recs.git" })).toEqual([
      { repo: "lcnunes09/parks-and-recs", source: "clone" },
    ]);
  });

  it("adds the ones added on this computer, then the roster's, without repeats (case does not matter)", () => {
    expect(
      resolveReadRepos({
        originUrl: "https://github.com/a/one",
        added: "b/two,A/ONE",
        roster: ["c/three", "b/Two"],
      }),
    ).toEqual([
      { repo: "a/one", source: "clone" },
      { repo: "b/two", source: "added" },
      { repo: "c/three", source: "roster" },
    ]);
  });

  it("reads nothing when there is no origin, nothing added and an empty roster", () => {
    expect(resolveReadRepos({})).toEqual([]);
  });
});

describe("the origin of a local git copy", () => {
  it("reads the address of the origin remote and ignores other remotes", () => {
    const config = [
      "[core]",
      "\trepositoryformatversion = 0",
      '[remote "upstream"]',
      "\turl = https://github.com/other/thing.git",
      '[remote "origin"]',
      "\turl = git@github.com:me/office.git",
      "\tfetch = +refs/heads/*:refs/remotes/origin/*",
    ].join("\n");
    expect(originUrlFromGitConfig(config)).toBe("git@github.com:me/office.git");
  });

  it("copes with spaces and Windows line ends", () => {
    expect(originUrlFromGitConfig('[remote "origin"]\r\n  url=https://github.com/a/b.git\r\n')).toBe(
      "https://github.com/a/b.git",
    );
  });

  it("says nothing when there is no origin", () => {
    expect(originUrlFromGitConfig("[core]\n\tbare = false\n")).toBeUndefined();
    expect(originUrlFromGitConfig('[remote "upstream"]\n\turl = x\n')).toBeUndefined();
  });
});

describe("repositories found locally but not read", () => {
  it("keeps only the github.com ones that are not read yet, once each, ignoring case", () => {
    const found = ["me/office", "Acme/Hub", "acme/hub", "x/y"];
    expect(unreadRepos(found, ["ME/office"])).toEqual(["Acme/Hub", "x/y"]);
  });
});

describe("repositories heard from notes (cleanup-gaps)", () => {
  const saved = [{ repo: "me/office", source: "clone" as const }];

  it("adds a heard repository after the saved ones, marked as from notes", () => {
    expect(withHeardRepos(saved, ["me/next-game"])).toEqual([
      ...saved,
      { repo: "me/next-game", source: "notes" },
    ]);
  });

  it("keeps a saved repository once, with its own source, whatever the case", () => {
    expect(withHeardRepos(saved, ["ME/Office", "me/office"])).toEqual(saved);
  });

  it("keeps only plain owner/name values and a small number of them", () => {
    expect(withHeardRepos([], ["a/b/c", "../x", "me/ok", "no-slash"]).map((r) => r.repo)).toEqual(["me/ok"]);
    const many = Array.from({ length: 30 }, (_, i) => `me/r${String(i)}`);
    expect(withHeardRepos([], many)).toHaveLength(MAX_HEARD_REPOS);
  });
});
