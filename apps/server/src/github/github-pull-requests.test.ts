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
      { repo: "o/r", number: 7, branch: "feat/topic", state: "open", unread: "read-failed" },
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

describe("looking up one pull request (clear-stale-rows)", () => {
  const OLD = { ...PAGE[1], number: 3, title: "SECRET TITLE", body: "SECRET BODY", user: { login: "x" } };

  it("reads exactly that pull request, read-only, and keeps only the five fields", async () => {
    const { calls, fetchFn } = fakeGithub({ body: OLD });
    const record = await githubPullRequestSource({ token: "ghp_test", fetch: fetchFn }).get?.("o/r", 3);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ method: "GET", authorization: "Bearer ghp_test" });
    expect(calls[0]?.url).toBe("https://api.github.com/repos/o/r/pulls/3");
    expect(record).toEqual({
      repo: "o/r",
      number: 3,
      branch: "feat/old",
      state: "merged",
      at: Date.parse("2026-12-19T10:00:00Z"),
    });
    expect(JSON.stringify(record)).not.toContain("SECRET");
  });

  it("refuses a repository that is not a plain owner/name, and a number that is not a whole number", async () => {
    const { calls, fetchFn } = fakeGithub({ body: OLD });
    const source = githubPullRequestSource({ token: "t", fetch: fetchFn });
    await expect(source.get?.("o/r/../../x", 3)).rejects.toThrow("not a repository name");
    await expect(source.get?.("o/r", 1.5)).rejects.toThrow("not a pull request number");
    await expect(source.get?.("o/r", -1)).rejects.toThrow("not a pull request number");
    expect(calls).toHaveLength(0);
  });

  it("gives no record when GitHub says there is none (404), and does not throw", async () => {
    const { fetchFn } = fakeGithub({ status: 404, body: { message: "Not Found" } });
    await expect(
      githubPullRequestSource({ token: "t", fetch: fetchFn }).get?.("o/r", 3),
    ).resolves.toBeUndefined();
  });

  it("gives no record on a refusal of this one pull request, without saying the token is bad", async () => {
    for (const status of [401, 403]) {
      const { fetchFn } = fakeGithub({ status, body: {} });
      const answer = githubPullRequestSource({ token: "t", fetch: fetchFn }).get?.("o/r", 3);
      await expect(answer).resolves.toBeUndefined();
      await expect(answer).resolves.not.toBeInstanceOf(GithubRefusedError);
    }
  });

  it("gives no record when the answer is not a pull request", async () => {
    const { fetchFn } = fakeGithub({ body: ["nope"] });
    await expect(
      githubPullRequestSource({ token: "t", fetch: fetchFn }).get?.("o/r", 3),
    ).resolves.toBeUndefined();
  });

  it("stops looking up while GitHub says the hourly allowance is spent, and resumes after it resets", async () => {
    let calls = 0;
    let at = 1_000_000;
    const reset = Math.floor((at + 60_000) / 1000);
    const fetchFn = (): Promise<Response> => {
      calls += 1;
      return Promise.resolve(
        new Response(JSON.stringify(OLD), {
          status: 200,
          headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) },
        }),
      );
    };
    const source = githubPullRequestSource({ token: "t", fetch: fetchFn, now: () => at });
    await source.get?.("o/r", 3);
    expect(calls).toBe(1);
    await expect(source.get?.("o/r", 4)).resolves.toBeUndefined();
    expect(calls).toBe(1);
    at += 120_000;
    await source.get?.("o/r", 4);
    expect(calls).toBe(2);
  });
});
