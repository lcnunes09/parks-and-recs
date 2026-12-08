import { describe, expect, it } from "vitest";
import { parseGithubRemote, resolveUpdateRepo, UPSTREAM_REPO } from "./update-repo.ts";

describe("parseGithubRemote", () => {
  it.each([
    ["https://github.com/alex/my-office", "alex/my-office"],
    ["https://github.com/alex/my-office.git", "alex/my-office"],
    ["git@github.com:alex/my-office.git", "alex/my-office"],
    ["ssh://git@github.com/alex/my-office.git", "alex/my-office"],
  ])("reads %s", (url, expected) => {
    expect(parseGithubRemote(url)).toBe(expected);
  });

  it.each([
    ["another host", "https://example.com/alex/my-office"],
    ["a look-alike host", "https://github.com.evil.test/alex/my-office"],
    ["a path with extra parts", "https://github.com/alex/my-office/../x"],
    ["odd characters", "https://github.com/alex/my office;rm"],
    ["empty", ""],
  ])("ignores %s", (_name, url) => {
    expect(parseGithubRemote(url)).toBeUndefined();
  });
});

describe("resolveUpdateRepo", () => {
  it("uses the named project first, whatever the copy's origin is", () => {
    expect(resolveUpdateRepo({ setting: "sam/office", originUrl: "https://github.com/alex/my-office" })).toBe(
      "sam/office",
    );
  });

  it("uses the copy's own origin for a fork", () => {
    expect(resolveUpdateRepo({ originUrl: "git@github.com:alex/my-office.git" })).toBe("alex/my-office");
  });

  it("follows the original when there is no origin or it is not GitHub", () => {
    expect(resolveUpdateRepo({})).toBe(UPSTREAM_REPO);
    expect(resolveUpdateRepo({ originUrl: "https://example.com/a/b" })).toBe(UPSTREAM_REPO);
  });

  it("ignores a setting that is not an owner/name pair", () => {
    expect(resolveUpdateRepo({ setting: "../../etc; rm" })).toBe(UPSTREAM_REPO);
  });
});
