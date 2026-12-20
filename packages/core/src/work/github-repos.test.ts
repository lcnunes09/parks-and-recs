import { describe, expect, it } from "vitest";
import { parseRepoList, parseRepoName, repoWithout, reposWith, resolveReadRepos } from "./github-repos.ts";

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
