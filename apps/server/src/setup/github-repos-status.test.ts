import type { PullRequestRecord, PullRequestSource } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { fakeSystem } from "../test-support/fake-setup-system.ts";
import { GithubRefusedError } from "../github/github-pull-requests.ts";
import { githubReposStatus } from "./github-repos-status.ts";

const ENV = "/home/me/.parks-and-recs/office.env";
const BASE = `OFFICE_TOKEN=${"t".repeat(43)}\nGITHUB_READ_TOKEN=github_pat_secret\nGITHUB_REPOS=me/library\n`;
const ORIGIN = "git@github.com:me/office.git";
const rec = (repo: string, number: number, state: PullRequestRecord["state"]): PullRequestRecord => ({
  repo,
  number,
  branch: "b",
  state,
});

const run = (answers: Record<string, readonly PullRequestRecord[] | Error>, env = BASE, ref?: string) => {
  const fake = fakeSystem({ files: { [ENV]: env } });
  const source: PullRequestSource = {
    list: (repo) => {
      // eslint-disable-next-line security/detect-object-injection -- test table
      const answer = answers[repo] ?? [];
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
  return githubReposStatus(fake.system, ORIGIN, source, ref);
};

describe("office:github-repos -- status", () => {
  it("says whether a token is set, never what it is, and reads each repository once", async () => {
    const out = await run({
      "me/office": [rec("me/office", 1, "merged"), rec("me/office", 2, "open")],
      "me/library": [rec("me/library", 316, "merged")],
    });
    const text = out.lines.join("\n");
    expect(text).toContain("Read token: set");
    expect(text).not.toContain("github_pat_secret");
    expect(text).toContain("me/office (this clone): read, 2 pull requests, 1 merged");
    expect(text).toContain("me/library (added on this computer): read, 1 pull request, 1 merged");
  });

  it("says a repository is refused, with the reason", async () => {
    const out = await run({ "me/library": new GithubRefusedError(404) });
    expect(out.lines.join("\n")).toContain("me/library (added on this computer): GitHub refused the token");
  });

  it("says when GitHub cannot be reached", async () => {
    const out = await run({ "me/library": new Error("offline") });
    expect(out.lines.join("\n")).toContain("could not reach GitHub");
  });

  it("says there is no token and reads nothing", async () => {
    const out = await run({}, `OFFICE_TOKEN=${"t".repeat(43)}\n`);
    expect(out.lines.join("\n")).toContain("Read token: not set");
    expect(out.lines.join("\n")).toContain("docs/github-read-token.md");
  });

  it("tells what it finds for one pull request, in any case of the repository name", async () => {
    const out = await run({ "me/library": [rec("me/library", 316, "merged")] }, BASE, "Me/Library#316");
    expect(out.lines.join("\n")).toContain("Me/Library#316: merged");
    const missing = await run({ "me/library": [] }, BASE, "me/library#999");
    expect(missing.lines.join("\n")).toContain("me/library#999: not found");
    const unlisted = await run({}, BASE, "x/y#1");
    expect(unlisted.lines.join("\n")).toContain("x/y is not one of the repositories read");
  });
});
