import { describe, expect, it } from "vitest";
import { GithubRefusedError, githubPullRequestSource } from "./github-pull-requests.ts";

interface Call {
  readonly url: string;
  readonly method: string;
  readonly authorization: string | null;
}

function fakeGithub(answer: { status?: number; body?: unknown }) {
  const calls: Call[] = [];
  const fetchFn = (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof url === "string" ? url : url instanceof URL ? url.href : url.url,
      method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("authorization"),
    });
    return Promise.resolve(new Response(JSON.stringify(answer.body ?? []), { status: answer.status ?? 200 }));
  };
  return { calls, fetchFn };
}

const PAGE = [
  {
    number: 7,
    state: "open",
    draft: false,
    merged_at: null,
    closed_at: null,
    head: { ref: "feat/topic", sha: "abc" },
    title: "SECRET TITLE",
    body: "SECRET BODY",
    user: { login: "someone" },
  },
  {
    number: 6,
    state: "closed",
    draft: false,
    merged_at: "2026-12-19T10:00:00Z",
    closed_at: "2026-12-19T10:00:00Z",
    head: { ref: "feat/old" },
  },
  {
    number: 5,
    state: "closed",
    draft: false,
    merged_at: null,
    closed_at: "2026-12-18T10:00:00Z",
    head: { ref: "x" },
  },
  { number: 4, state: "open", draft: true, merged_at: null, closed_at: null, head: { ref: "wip" } },
];

describe("the GitHub reader", () => {
  it("only reads: GETs with the token, the first to the listed repository's pull request list", async () => {
    const { calls, fetchFn } = fakeGithub({ body: PAGE });
    await githubPullRequestSource({ token: "ghp_test", fetch: fetchFn }).list("lcnunes09/parks-and-recs");
    expect(calls.every((c) => c.method === "GET")).toBe(true);
    expect(calls.every((c) => c.authorization === "Bearer ghp_test")).toBe(true);
    expect(calls[0]?.url.startsWith("https://api.github.com/repos/lcnunes09/parks-and-recs/pulls?")).toBe(
      true,
    );
    expect(calls[0]?.authorization).toBe("Bearer ghp_test");
  });

  it("keeps only repo, number, branch, state and time, never title, text or author", async () => {
    const { fetchFn } = fakeGithub({ body: PAGE });
    const records = await githubPullRequestSource({ token: "t", fetch: fetchFn }).list("o/r");
    expect(records).toEqual([
      { repo: "o/r", number: 7, branch: "feat/topic", state: "open" },
      { repo: "o/r", number: 6, branch: "feat/old", state: "merged", at: Date.parse("2026-12-19T10:00:00Z") },
      { repo: "o/r", number: 5, branch: "x", state: "closed", at: Date.parse("2026-12-18T10:00:00Z") },
      { repo: "o/r", number: 4, branch: "wip", state: "draft" },
    ]);
    expect(JSON.stringify(records)).not.toContain("SECRET");
  });

  it("refuses to read a repository that is not a plain owner/name", async () => {
    const { calls, fetchFn } = fakeGithub({});
    await expect(
      githubPullRequestSource({ token: "t", fetch: fetchFn }).list("../../user"),
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  it("says the token is refused on 401 and 403, so the office falls back to not connected", async () => {
    for (const status of [401, 403, 404]) {
      const { fetchFn } = fakeGithub({ status, body: { message: "no" } });
      await expect(
        githubPullRequestSource({ token: "t", fetch: fetchFn }).list("o/r"),
      ).rejects.toBeInstanceOf(GithubRefusedError);
    }
  });

  it("treats any other failure as a plain error to try again later", async () => {
    const { fetchFn } = fakeGithub({ status: 502 });
    const failure = githubPullRequestSource({ token: "t", fetch: fetchFn }).list("o/r");
    await expect(failure).rejects.toThrow();
    await expect(failure).rejects.not.toBeInstanceOf(GithubRefusedError);
  });

  it("never puts the token in an error", async () => {
    const { fetchFn } = fakeGithub({ status: 401 });
    const error: unknown = await githubPullRequestSource({ token: "ghp_supersecret", fetch: fetchFn })
      .list("o/r")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain("ghp_supersecret");
  });

  it("ignores entries that are not pull requests", async () => {
    const { fetchFn } = fakeGithub({
      body: [{ number: "x" }, null, 3, { number: 2, state: "open", head: {} }],
    });
    expect(await githubPullRequestSource({ token: "t", fetch: fetchFn }).list("o/r")).toEqual([]);
  });
});
