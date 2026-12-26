import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GitHubRefusal, ReleaseReadError, RosaSetupError } from "./github-port.ts";
import { callAllowed, GitHubApi } from "./github-api.ts";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PEM = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const SHA = "a".repeat(40);

type Route = (init: RequestInit, url: URL) => { status?: number; body?: unknown } | undefined;

function fakeFetch(routes: Record<string, unknown>) {
  const calls: { method: string; path: string; auth: string; body: string | undefined }[] = [];
  const fetchFn = ((input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const method = init.method ?? "GET";
    const key = `${method} ${url.pathname}`;
    const headers = new Headers(init.headers);
    calls.push({
      method,
      path: url.pathname + url.search,
      auth: headers.get("authorization") ?? "",
      body: init.body as string | undefined,
    });
    const hit = new Map(Object.entries(routes)).get(key);
    if (hit === undefined)
      return Promise.resolve(new Response(JSON.stringify({ message: "Not Found" }), { status: 404 }));
    const answer =
      typeof hit === "function"
        ? (hit as Route)(init, url)
        : hit !== null && typeof hit === "object" && "status" in hit
          ? (hit as { status: number; body: unknown })
          : { body: hit };
    return Promise.resolve(
      new Response(JSON.stringify(answer?.body ?? {}), { status: answer?.status ?? 200 }),
    );
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}

const without = (routes: Record<string, unknown>, key: string): Record<string, unknown> =>
  Object.fromEntries(Object.entries(routes).filter(([name]) => name !== key));

const healthyRoutes = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  "GET /repos/o/r/installation": { id: 99 },
  "POST /app/installations/99/access_tokens": { token: "ghs_install", expires_at: "2099-01-01T00:00:00Z" },
  "GET /repos/o/r": { default_branch: "main" },
  "GET /repos/o/r/commits/main": { sha: SHA },
  "GET /repos/o/r/rules/branches/main": [{ type: "pull_request" }],
  "GET /repos/o/r/rulesets": [{ id: 5, target: "branch" }],
  "GET /repos/o/r/rulesets/5": {
    enforcement: "active",
    bypass_actors: [{ actor_type: "RepositoryRole", actor_id: 5 }],
  },
  [`GET /repos/o/r/commits/${SHA}/check-runs`]: {
    check_runs: [{ status: "completed", conclusion: "success" }],
  },
  [`GET /repos/o/r/commits/${SHA}/status`]: { state: "success", statuses: [{ state: "success" }] },
  "GET /repos/o/r/tags": [{ name: "v0.9.0" }, { name: "v1.0.0" }, { name: "nightly" }],
  "GET /repos/o/r/commits/v1.0.0": { commit: { committer: { date: "2026-12-01T00:00:00Z" } } },
  [`GET /repos/o/r/compare/v1.0.0...${SHA}`]: { ahead_by: 3 },
  "GET /repos/o/r/pulls": (_init: RequestInit, url: URL) =>
    url.searchParams.get("state") === "open"
      ? {
          body: [
            { number: 12, labels: [{ name: "release-blocker" }] },
            { number: 13, labels: [] },
          ],
        }
      : {
          body: [
            {
              number: 7,
              title: "feat: a",
              body: "Does a.",
              html_url: "https://github.com/o/r/pull/7",
              merged_at: "2026-12-05T00:00:00Z",
            },
            { number: 6, title: "old", body: "", html_url: "u", merged_at: "2026-11-01T00:00:00Z" },
            { number: 5, title: "closed unmerged", body: "", html_url: "u", merged_at: null },
          ],
        },
  "GET /repos/o/r/contents/.github/workflows": [
    { name: "release.yml", path: ".github/workflows/release.yml" },
  ],
  "GET /repos/o/r/contents/.github/workflows/release.yml": {
    content: Buffer.from("name: Ship it\non:\n  release:\n    types: [published]\n").toString("base64"),
  },
  ...extra,
});

const api = (routes: Record<string, unknown>) => {
  const { fetchFn, calls } = fakeFetch(routes);
  return {
    calls,
    github: new GitHubApi({ appId: "123", privateKeyPem: PEM, fetch: fetchFn, now: () => 1_700_000_000_000 }),
  };
};

describe("the allow-list of GitHub calls (spec: The limit holds even if Rosa misbehaves)", () => {
  it("allows reading and creating a release, and nothing else", () => {
    expect(callAllowed("GET", "/repos/o/r/pulls")).toBe(true);
    expect(callAllowed("POST", "/repos/o/r/releases")).toBe(true);
    // The one read added for the install status: one release by its version tag, GET only.
    expect(callAllowed("GET", "/repos/o/r/releases/tags/v1.2.0")).toBe(true);
    // The one read added for the connect card: the App's own page address, GET only.
    expect(callAllowed("GET", "/app")).toBe(true);
    for (const [method, path] of [
      ["POST", "/app"],
      ["PATCH", "/app"],
      ["GET", "/app/installations"],
      ["POST", "/repos/o/r/rulesets"],
      ["DELETE", "/repos/o/r/rulesets/5"],
      ["PUT", "/repos/o/r/pulls/7/merge"],
      ["DELETE", "/repos/o/r/git/refs/heads/main"],
      ["POST", "/repos/o/r/git/refs"],
      ["PATCH", "/repos/o/r/releases/1"],
      ["DELETE", "/repos/o/r/releases/1"],
      ["PUT", "/repos/o/r/contents/README.md"],
      ["POST", "/repos/o/r/pulls/7/reviews"],
      ["GET", "/user/keys"],
      ["POST", "/repos/o/r/releases/tags/v1.0.0"],
      ["PATCH", "/repos/o/r/releases/tags/v1.0.0"],
      ["DELETE", "/repos/o/r/releases/tags/v1.0.0"],
      ["GET", "/repos/o/r/releases/tags/../../git/refs"],
      ["GET", "/repos/o/r/releases/tags/not-a-version"],
      ["GET", "/repos/o/r/releases/tags/v1.0.0/assets"],
      ["POST", "/repos/o/r/releases/../git/refs"],
    ] as const) {
      expect(callAllowed(method, path), `${method} ${path}`).toBe(false);
    }
  });
});

describe("GitHubApi", () => {
  it("signs in as the App, then uses a short-lived installation token", async () => {
    const { github, calls } = api(healthyRoutes());
    await github.inspect("o/r");
    expect(calls[0]?.auth).toMatch(/^Bearer ey/);
    expect(calls.find((c) => c.path === "/repos/o/r")?.auth).toBe("Bearer ghs_install");
    expect(calls.filter((c) => c.path.startsWith("/app/installations/99/access_tokens"))).toHaveLength(1);
  });

  it("reads the facts of a connected project", async () => {
    const { github } = api(healthyRoutes());
    const facts = await github.inspect("o/r");
    expect(facts).toMatchObject({
      defaultBranch: "main",
      headSha: SHA,
      installed: true,
      requiresPullRequest: true,
      appCanBypass: false,
      mainChecks: "green",
      lastTag: "v1.0.0",
      existingTags: ["v0.9.0", "v1.0.0", "nightly"],
      commitsSinceLastTag: 3,
      openBlockers: [12],
      openPulls: [12, 13],
      releaseWorkflows: ["Ship it"],
    });
    expect(facts.mergedPulls).toEqual([
      { number: 7, title: "feat: a", body: "Does a.", url: "https://github.com/o/r/pull/7" },
    ]);
  });

  it("the App on the bypass list is seen", async () => {
    const { github } = api(
      healthyRoutes({
        "GET /repos/o/r/rulesets/5": {
          enforcement: "active",
          bypass_actors: [{ actor_type: "Integration", actor_id: 123 }],
        },
      }),
    );
    expect((await github.inspect("o/r")).appCanBypass).toBe(true);
  });

  it("a rule list it cannot read counts as 'can bypass' (fail closed)", async () => {
    let routes = healthyRoutes();
    routes = without(routes, "GET /repos/o/r/rulesets");
    expect((await api(routes).github.inspect("o/r")).appCanBypass).toBe(true);
  });

  it("no installation means not connected", async () => {
    const { github } = api({ "GET /repos/o/r/installation": undefined });
    expect(await github.inspect("o/r")).toMatchObject({ installed: false, requiresPullRequest: false });
  });

  it("checks that fail or still run are not green", async () => {
    const failing = healthyRoutes({
      [`GET /repos/o/r/commits/${SHA}/check-runs`]: {
        check_runs: [{ status: "completed", conclusion: "failure" }],
      },
    });
    expect((await api(failing).github.inspect("o/r")).mainChecks).toBe("failing");
    const running = healthyRoutes({
      [`GET /repos/o/r/commits/${SHA}/check-runs`]: {
        check_runs: [{ status: "in_progress", conclusion: null }],
      },
    });
    expect((await api(running).github.inspect("o/r")).mainChecks).toBe("running");
    const none = healthyRoutes({
      [`GET /repos/o/r/commits/${SHA}/check-runs`]: { check_runs: [] },
      [`GET /repos/o/r/commits/${SHA}/status`]: { state: "pending", statuses: [] },
    });
    expect((await api(none).github.inspect("o/r")).mainChecks).toBe("unknown");
  });

  it("creates a release on the exact commit, as a draft or not", async () => {
    const { github, calls } = api(
      healthyRoutes({
        "GET /repos/o/r/releases/latest": { name: "Our Project v1.0.0" },
        "POST /repos/o/r/releases": {
          status: 201,
          body: { html_url: "https://github.com/o/r/releases/tag/v1.1.0" },
        },
      }),
    );
    const out = await github.createRelease({
      repo: "o/r",
      version: "v1.1.0",
      sha: SHA,
      notes: "- a",
      draft: false,
    });
    expect(out.url).toBe("https://github.com/o/r/releases/tag/v1.1.0");
    const post = calls.find((c) => c.method === "POST" && c.path === "/repos/o/r/releases");
    expect(JSON.parse(post?.body ?? "{}")).toEqual({
      tag_name: "v1.1.0",
      target_commitish: SHA,
      name: "Our Project v1.1.0",
      body: "- a",
      draft: false,
    });
  });

  it("with no earlier release to copy, the name is the project's name and the version", async () => {
    const { github, calls } = api(healthyRoutes({ "POST /repos/o/r/releases": { status: 201, body: {} } }));
    await github.createRelease({ repo: "o/r", version: "v1.1.0", sha: SHA, notes: "x", draft: false });
    const post = calls.find((c) => c.method === "POST" && c.path === "/repos/o/r/releases");
    expect(JSON.parse(post?.body ?? "{}")).toMatchObject({ name: "R v1.1.0" });
  });

  it("GitHub saying no is a final refusal", async () => {
    const { github } = api(
      healthyRoutes({
        "POST /repos/o/r/releases": {
          status: 403,
          body: { message: "Resource not accessible by integration" },
        },
      }),
    );
    await expect(
      github.createRelease({ repo: "o/r", version: "v1.1.0", sha: SHA, notes: "x", draft: false }),
    ).rejects.toBeInstanceOf(GitHubRefusal);
  });

  it("a server error is not a refusal", async () => {
    const { github } = api(healthyRoutes({ "POST /repos/o/r/releases": { status: 502, body: {} } }));
    const error = await github
      .createRelease({ repo: "o/r", version: "v1.1.0", sha: SHA, notes: "x", draft: false })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(GitHubRefusal);
  });

  it("says which answer it got when the project or its main line cannot be read", async () => {
    let noInfo = healthyRoutes();
    noInfo = without(noInfo, "GET /repos/o/r");
    await expect(api(noInfo).github.inspect("o/r")).rejects.toThrow(
      /answered 404 when Rosa read the project/,
    );
    let noHead = healthyRoutes();
    noHead = without(noHead, "GET /repos/o/main");
    noHead = without(noHead, "GET /repos/o/r/commits/main");
    await expect(api(noHead).github.inspect("o/r")).rejects.toThrow(
      /answered 404 when Rosa read the main line/,
    );
    await expect(api(noHead).github.headOf("o/r")).rejects.toThrow(
      /answered 404 when Rosa read the main line/,
    );
  });

  it("says the sign-in was refused, not that the App is missing, when GitHub answers 401", async () => {
    const routes = healthyRoutes({
      "GET /repos/o/r/installation": { status: 401, body: { message: "bad" } },
    });
    const error = await api(routes)
      .github.inspect("o/r")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RosaSetupError);
    expect((error as Error).message).toMatch(/refused Rosa's App sign-in.*App ID.*clock/);
  });

  it("says the key file is not a usable key, without printing any of it", async () => {
    const { fetchFn } = fakeFetch(healthyRoutes());
    const broken = new GitHubApi({
      appId: "123",
      privateKeyPem: "-----BEGIN PRIVATE KEY-----\nSECRETTEXT\n-----END PRIVATE KEY-----",
      fetch: fetchFn,
      now: () => 1_700_000_000_000,
    });
    const error = await broken.inspect("o/r").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RosaSetupError);
    expect((error as Error).message).toMatch(/key file could not be used to sign in/);
    expect((error as Error).message).not.toMatch(/SECRETTEXT/);
  });

  it("names the call that failed when the network drops on one read", async () => {
    const { fetchFn } = fakeFetch(healthyRoutes());
    const dropping = ((input: string, init?: RequestInit) =>
      input.includes("/compare/")
        ? Promise.reject(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } }))
        : fetchFn(input, init)) as unknown as typeof fetch;
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: dropping,
      now: () => 1_700_000_000_000,
      sleep: () => Promise.resolve(),
    });
    const error = await github.inspect("o/r").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReleaseReadError);
    expect((error as Error).message).toMatch(/connection was reset.*commits since the last release/);
    expect((error as Error).message).not.toMatch(/o\/r|ghs_install/);
  });

  it("asks for a fresh connection on every read, so a socket that died while the office was busy is never reused", async () => {
    const seen: (string | null)[] = [];
    const { fetchFn } = fakeFetch(healthyRoutes());
    const watching = ((input: string, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get("connection"));
      return fetchFn(input, init);
    }) as unknown as typeof fetch;
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: watching,
      now: () => 1_700_000_000_000,
      sleep: () => Promise.resolve(),
    });
    await github.inspect("o/r");
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.every((value) => value === "close")).toBe(true);
  });

  it("reads the pull requests again when the socket is closed on the first three tries", async () => {
    const { fetchFn } = fakeFetch(healthyRoutes());
    let dead = 3;
    const closing = ((input: string, init?: RequestInit) => {
      if (input.includes("/pulls?state=closed") && dead > 0) {
        dead -= 1;
        return Promise.reject(
          Object.assign(new TypeError("terminated"), {
            cause: Object.assign(new Error("x"), { code: "UND_ERR_SOCKET" }),
          }),
        );
      }
      return fetchFn(input, init);
    }) as unknown as typeof fetch;
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: closing,
      now: () => 1_700_000_000_000,
      sleep: () => Promise.resolve(),
    });
    await expect(github.inspect("o/r")).resolves.toMatchObject({ installed: true });
  });

  it("says a closed socket in plain words and names what was being read", async () => {
    const { fetchFn } = fakeFetch(healthyRoutes());
    const closing = ((input: string, init?: RequestInit) =>
      input.includes("/pulls?state=closed")
        ? Promise.reject(
            Object.assign(new TypeError("terminated"), {
              cause: Object.assign(new Error("x"), { code: "UND_ERR_SOCKET" }),
            }),
          )
        : fetchFn(input, init)) as unknown as typeof fetch;
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: closing,
      now: () => 1_700_000_000_000,
      sleep: () => Promise.resolve(),
    });
    const error = await github.inspect("o/r").catch((e: unknown) => e);
    expect((error as Error).message).toBe(
      "the connection closed before GitHub finished answering (reading the pull requests)",
    );
  });

  it("names the step when GitHub's answer has an unexpected shape", async () => {
    const routes = healthyRoutes({ "GET /repos/o/r/commits/v1.0.0": { commit: null } });
    const error = await api(routes)
      .github.inspect("o/r")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReleaseReadError);
    expect((error as Error).message).toMatch(/could not make sense of.*merged work since the last release/);
  });

  it("does not call a reply a timeout when the office itself was frozen while waiting", async () => {
    const { fetchFn } = fakeFetch(healthyRoutes());
    let installationTries = 0;
    let freeze = 0;
    let first = true;
    const slowFirst = ((input: string, init?: RequestInit) => {
      if (input.endsWith("/installation")) installationTries += 1;
      if (!first) return fetchFn(input, init);
      first = false;
      // GitHub's reply is ready at 450 ms; the 300 ms limit fires "late" because the office was frozen meanwhile.
      setTimeout(() => {
        freeze = 40_000;
      }, 150);
      return new Promise<Response>((resolve, reject) => {
        const answer = setTimeout(() => {
          resolve(fetchFn(input, init));
        }, 450);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(answer);
          reject(init.signal?.reason as Error);
        });
      });
    }) as unknown as typeof fetch;
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: slowFirst,
      now: () => Date.now() + freeze,
      timeoutMs: 300,
      sleep: () => Promise.resolve(),
    });
    await expect(github.headOf("o/r")).resolves.toBe(SHA);
    // The first try was waited for: a retry would have hidden the problem this test is about.
    expect(installationTries).toBe(1);
  });

  it("an unreadable rule counts as 'can bypass' too", async () => {
    let routes = healthyRoutes();
    routes = without(routes, "GET /repos/o/r/rulesets/5");
    expect((await api(routes).github.inspect("o/r")).appCanBypass).toBe(true);
  });

  it("reads every page of tags, so an old version beyond the first hundred still counts as existing", async () => {
    const page = (n: number) =>
      Array.from({ length: 100 }, (_, i) => ({ name: `v0.${String(n)}.${String(i)}` }));
    const pages = new Map<string, unknown>([
      ["1", page(1)],
      ["2", page(2)],
      ["3", [{ name: "v0.0.1" }]],
    ]);
    const routes = healthyRoutes({
      "GET /repos/o/r/tags": (_init: RequestInit, url: URL) => ({
        body: pages.get(url.searchParams.get("page") ?? "1") ?? [],
      }),
    });
    const facts = await api(routes).github.inspect("o/r");
    expect(facts.existingTags).toHaveLength(201);
    expect(facts.existingTags).toContain("v0.0.1");
  });

  it("a project with no release yet: the first release, no workflows, no rule", async () => {
    let routes = healthyRoutes({ "GET /repos/o/r/tags": [] });
    routes = without(routes, "GET /repos/o/r/rules/branches/main");
    routes = without(routes, "GET /repos/o/r/contents/.github/workflows");
    const facts = await api(routes).github.inspect("o/r");
    expect(facts).toMatchObject({
      lastTag: undefined,
      commitsSinceLastTag: 1,
      requiresPullRequest: false,
      releaseWorkflows: [],
    });
    expect(facts.mergedPulls.map((p) => p.number)).toEqual([7, 6]);
  });

  it("a failing commit status, or checks that cannot be read, are not green", async () => {
    const failing = healthyRoutes({
      [`GET /repos/o/r/commits/${SHA}/status`]: { state: "failure", statuses: [{ state: "failure" }] },
    });
    expect((await api(failing).github.inspect("o/r")).mainChecks).toBe("failing");
    const pending = healthyRoutes({
      [`GET /repos/o/r/commits/${SHA}/status`]: { state: "pending", statuses: [{ state: "pending" }] },
    });
    expect((await api(pending).github.inspect("o/r")).mainChecks).toBe("running");
    let unreadable = healthyRoutes();
    unreadable = without(unreadable, `GET /repos/o/r/commits/${SHA}/check-runs`);
    expect((await api(unreadable).github.inspect("o/r")).mainChecks).toBe("unknown");
  });

  it("a last tag it cannot read means nothing counts as new merged work", async () => {
    let routes = healthyRoutes();
    routes = without(routes, "GET /repos/o/r/commits/v1.0.0");
    routes = without(routes, `GET /repos/o/r/compare/v1.0.0...${SHA}`);
    const facts = await api(routes).github.inspect("o/r");
    expect(facts.mergedPulls).toEqual([]);
    expect(facts.commitsSinceLastTag).toBe(0);
  });

  it("a workflow file that is not a release workflow is not listed, and an unnamed one shows its file name", async () => {
    const routes = healthyRoutes({
      "GET /repos/o/r/contents/.github/workflows": [
        { name: "ci.yml" },
        { name: "ship.yml" },
        { name: "notes.txt" },
      ],
      "GET /repos/o/r/contents/.github/workflows/ci.yml": {
        content: Buffer.from("on: push\n").toString("base64"),
      },
      "GET /repos/o/r/contents/.github/workflows/ship.yml": {
        content: Buffer.from("on:\n  release:\n").toString("base64"),
      },
    });
    expect((await api(routes).github.inspect("o/r")).releaseWorkflows).toEqual(["ship.yml"]);
  });

  it("an App that is not installed is refused when creating a release", async () => {
    const { github } = api({});
    await expect(
      github.createRelease({ repo: "o/r", version: "v1.1.0", sha: SHA, notes: "x", draft: false }),
    ).rejects.toBeInstanceOf(GitHubRefusal);
    await expect(
      github.createRelease({ repo: "bad", version: "v1.1.0", sha: SHA, notes: "x", draft: false }),
    ).rejects.toThrow();
  });

  it("a token that cannot be minted means not installed", async () => {
    const { github } = api(
      healthyRoutes({ "POST /app/installations/99/access_tokens": { status: 500, body: {} } }),
    );
    expect((await github.inspect("o/r")).installed).toBe(false);
  });

  it("a release answer with no link still returns", async () => {
    const { github } = api(healthyRoutes({ "POST /repos/o/r/releases": { status: 201, body: {} } }));
    expect(
      (await github.createRelease({ repo: "o/r", version: "v1.1.0", sha: SHA, notes: "x", draft: true })).url,
    ).toBe("");
  });

  it("an answer that is not JSON is treated as empty, not as a crash", async () => {
    const calls: string[] = [];
    const fetchFn = ((input: string) => {
      calls.push(input);
      return Promise.resolve(new Response("<html>oops</html>", { status: 200 }));
    }) as unknown as typeof fetch;
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: fetchFn,
      now: () => 1_700_000_000_000,
    });
    expect((await github.inspect("o/r")).installed).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("refuses an odd repository name before any call", async () => {
    const { github, calls } = api(healthyRoutes());
    await expect(github.inspect("o/r/../../x")).rejects.toThrow();
    expect(calls).toEqual([]);
  });
});

describe("GitHubApi.appPage (the address of Rosa's App on GitHub)", () => {
  it("reads it with the App's own sign-in and returns only the address", async () => {
    const { github, calls } = api({
      "GET /app": { html_url: "https://github.com/apps/rosa", slug: "rosa", id: 1 },
    });
    expect(await github.appPage()).toBe("https://github.com/apps/rosa");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.auth).toMatch(/^Bearer ey/);
  });

  it("is an error when GitHub does not answer with an address", async () => {
    const { github } = api({ "GET /app": { status: 401, body: {} } });
    await expect(github.appPage()).rejects.toThrow();
  });
});

describe("GitHubApi.readConnection (rosa-connect-new-repos: the three facts, read only)", () => {
  it("reads installed, rule and bypass for a project, and nothing else", async () => {
    const { github, calls } = api(healthyRoutes());
    expect(await github.readConnection("o/r")).toEqual({
      installed: true,
      requiresPullRequest: true,
      appCanBypass: false,
      otherRule: false,
    });
    expect(calls.every((c) => c.method === "GET" || c.path.startsWith("/app/installations/"))).toBe(true);
    // None of the heavier reads a release needs (tags, checks, pull requests).
    expect(calls.some((c) => c.path.includes("/tags") || c.path.includes("/check-runs"))).toBe(false);
  });

  it("says not installed, without reading anything else, when the App is not on the project", async () => {
    const { github, calls } = api({ "GET /repos/o/new/installation": { status: 404, body: {} } });
    expect(await github.readConnection("o/new")).toEqual({
      installed: false,
      requiresPullRequest: false,
      appCanBypass: false,
    });
    expect(calls).toHaveLength(1);
  });

  it("sees a project with no rule, and a rule the App can skip", async () => {
    const none = api(healthyRoutes({ "GET /repos/o/r/rules/branches/main": [] }));
    expect(await none.github.readConnection("o/r")).toMatchObject({
      installed: true,
      requiresPullRequest: false,
    });
    const skip = api(
      healthyRoutes({
        "GET /repos/o/r/rulesets/5": { bypass_actors: [{ actor_type: "Integration", actor_id: 123 }] },
      }),
    );
    expect(await skip.github.readConnection("o/r")).toMatchObject({ appCanBypass: true });
  });

  it("sees a main-line rule that does not need a pull request as another rule, to be left alone", async () => {
    const { github } = api(
      healthyRoutes({ "GET /repos/o/r/rules/branches/main": [{ type: "non_fast_forward" }] }),
    );
    expect(await github.readConnection("o/r")).toMatchObject({ requiresPullRequest: false, otherRule: true });
  });

  it("refuses an odd name before any call", async () => {
    const { github, calls } = api(healthyRoutes());
    await expect(github.readConnection("../etc")).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("GitHubApi.readInstallFiles (release-install-status)", () => {
  const tagRoute = "GET /repos/o/r/releases/tags/v1.2.0";
  const files = {
    assets: [
      { name: "parks-and-recs-v1.2.0.tgz", state: "uploaded", browser_download_url: "https://x/ignored" },
      { name: "parks-and-recs-v1.2.0.tgz.sha256", state: "starter" },
    ],
  };

  it("reads only the names and states of the attached files, with a GET", async () => {
    const { github, calls } = api(healthyRoutes({ [tagRoute]: files }));

    const read = await github.readInstallFiles("o/r", "v1.2.0");

    expect(read.assets).toEqual([
      { name: "parks-and-recs-v1.2.0.tgz", state: "uploaded" },
      { name: "parks-and-recs-v1.2.0.tgz.sha256", state: "starter" },
    ]);
    expect(calls.filter((c) => c.path.includes("/releases/tags/"))).toEqual([
      expect.objectContaining({ method: "GET", auth: "Bearer ghs_install" }),
    ]);
    expect(calls.every((c) => c.method === "GET" || c.path.includes("access_tokens"))).toBe(true);
  });

  it("refuses a tag that is not a plain version, and a repository that is not a plain name, before any call", async () => {
    const { github, calls } = api(healthyRoutes({ [tagRoute]: files }));

    await expect(github.readInstallFiles("o/r", "../../git/refs")).rejects.toThrow();
    await expect(github.readInstallFiles("o/r/../x", "v1.2.0")).rejects.toThrow();
    expect(calls).toEqual([]);
  });

  it("calls a refusal by GitHub a refusal, and a server hiccup a plain error", async () => {
    const forbidden = api(healthyRoutes({ [tagRoute]: { status: 403, body: { message: "no" } } }));
    await expect(forbidden.github.readInstallFiles("o/r", "v1.2.0")).rejects.toBeInstanceOf(GitHubRefusal);

    const hiccup = api(healthyRoutes({ [tagRoute]: { status: 502, body: {} } }));
    const error = await hiccup.github.readInstallFiles("o/r", "v1.2.0").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(GitHubRefusal);
  });

  it("is a refusal when the App is not installed on the project", async () => {
    const { github } = api(without(healthyRoutes(), "GET /repos/o/r/installation"));
    await expect(github.readInstallFiles("o/r", "v1.2.0")).rejects.toBeInstanceOf(GitHubRefusal);
  });
});

describe("GitHub reads survive a short hiccup (spec: A short connection problem does not stop a release)", () => {
  const fetchFailed = () => Object.assign(new TypeError("fetch failed"), { cause: { code: "ETIMEDOUT" } });
  const asFetch = (fn: (input: string, init: RequestInit) => Promise<Response>) =>
    fn as unknown as typeof fetch;
  const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  const make = (fn: (input: string, init: RequestInit) => Promise<Response>) => {
    const waits: number[] = [];
    const github = new GitHubApi({
      appId: "123",
      privateKeyPem: PEM,
      fetch: asFetch(fn),
      now: () => 1_700_000_000_000,
      sleep: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
    });
    return { github, waits };
  };

  it("a read that fails once and then works carries on", async () => {
    let failed = false;
    const { fetchFn } = fakeFetch(healthyRoutes());
    const { github, waits } = make((input, init) => {
      if (!failed && input.endsWith("/repos/o/r/commits/main")) {
        failed = true;
        return Promise.reject(fetchFailed());
      }
      return (fetchFn as unknown as (i: string, n: RequestInit) => Promise<Response>)(input, init);
    });
    await expect(github.headOf("o/r")).resolves.toBe(SHA);
    expect(waits).toHaveLength(1);
  });

  it("a read that fails every time gives up after four tries and says why", async () => {
    let tries = 0;
    const { fetchFn } = fakeFetch(healthyRoutes());
    const { github } = make((input, init) => {
      if (input.endsWith("/repos/o/r")) {
        tries += 1;
        return Promise.reject(fetchFailed());
      }
      return (fetchFn as unknown as (i: string, n: RequestInit) => Promise<Response>)(input, init);
    });
    await expect(github.headOf("o/r")).rejects.toThrow();
    expect(tries).toBe(4);
  });

  it("retries a busy GitHub (502, 503, 504) but never a real answer like 404", async () => {
    let busy = 0;
    let missing = 0;
    const { github } = make((input) => {
      if (input.endsWith("/installation")) return Promise.resolve(ok({ id: 99 }));
      if (input.endsWith("/access_tokens")) return Promise.resolve(ok({ token: "t" }));
      if (input.endsWith("/repos/o/r")) {
        busy += 1;
        return Promise.resolve(busy < 3 ? ok({}, 503) : ok({ default_branch: "main" }));
      }
      missing += 1;
      return Promise.resolve(ok({ message: "Not Found" }, 404));
    });
    await expect(github.headOf("o/r")).rejects.toThrow(/main line/);
    expect(busy).toBe(3);
    expect(missing).toBe(1);
  });

  it("says GitHub was busy, not that the App is missing, when the install look-up gets 503 every time", async () => {
    let tries = 0;
    const { github } = make((input) => {
      if (input.endsWith("/installation")) {
        tries += 1;
        return Promise.resolve(ok({ message: "busy" }, 503));
      }
      return Promise.resolve(ok({}));
    });
    const error = await github.inspect("o/r").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ReleaseReadError);
    expect(error).not.toBeInstanceOf(GitHubRefusal);
    expect((error as Error).message).toMatch(/GitHub was busy.*try again.*the App's install/);
    expect(tries).toBe(4);
    await expect(github.headOf("o/r")).rejects.toBeInstanceOf(ReleaseReadError);
  });

  it("still says the App is not installed when GitHub really answers 404", async () => {
    const { github } = make(() => Promise.resolve(ok({ message: "Not Found" }, 404)));
    await expect(github.headOf("o/r")).rejects.toBeInstanceOf(GitHubRefusal);
    await expect(github.inspect("o/r")).resolves.toMatchObject({ installed: false });
  });

  it("does not read a busy GitHub as an empty answer in any later read step", async () => {
    for (const status of [502, 503, 504]) {
      const { github } = make((input) => {
        if (input.endsWith("/installation")) return Promise.resolve(ok({ id: 99 }));
        if (input.endsWith("/access_tokens")) return Promise.resolve(ok({ token: "t" }));
        if (input.endsWith("/repos/o/r")) return Promise.resolve(ok({ default_branch: "main" }));
        if (input.includes("/commits/main")) return Promise.resolve(ok({ sha: SHA }));
        return Promise.resolve(ok({}, status));
      });
      const error = await github.inspect("o/r").catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ReleaseReadError);
      expect((error as Error).message).toMatch(/GitHub was busy/);
    }
  });

  it("never repeats the step that creates a release", async () => {
    let posts = 0;
    const { github } = make((input, init) => {
      if (input.endsWith("/installation")) return Promise.resolve(ok({ id: 99 }));
      if (input.endsWith("/access_tokens")) return Promise.resolve(ok({ token: "t" }));
      if (input.endsWith("/releases/latest")) return Promise.resolve(ok({ name: "x" }));
      if (init.method === "POST") {
        posts += 1;
        return Promise.reject(fetchFailed());
      }
      return Promise.resolve(ok({}));
    });
    await expect(
      github.createRelease({ repo: "o/r", version: "v1.1.0", sha: SHA, notes: "n", draft: false }),
    ).rejects.toThrow();
    expect(posts).toBe(1);
  });

  it("gives each attempt a time limit", async () => {
    const signals: (AbortSignal | null | undefined)[] = [];
    const { github } = make((_input, init) => {
      signals.push(init.signal);
      return Promise.resolve(ok({ id: 99, token: "t", default_branch: "main", sha: SHA }));
    });
    await github.headOf("o/r");
    expect(signals.length).toBeGreaterThan(0);
    expect(signals.every((s) => s instanceof AbortSignal)).toBe(true);
  });

  it("reads only the main line to confirm the head (two reads after sign-in)", async () => {
    const { fetchFn, calls } = fakeFetch(healthyRoutes());
    const github = new GitHubApi({ appId: "123", privateKeyPem: PEM, fetch: fetchFn, now: () => 1 });
    await expect(github.headOf("o/r")).resolves.toBe(SHA);
    expect(calls.map((c) => `${c.method} ${c.path}`).slice(2)).toEqual([
      "GET /repos/o/r",
      "GET /repos/o/r/commits/main",
    ]);
  });
});
