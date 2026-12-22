import { describe, expect, it } from "vitest";
import { githubPullRequestSource } from "./github-pull-requests.ts";

const SHA = "a".repeat(40);
const REPO = "o/r";

interface Route {
  readonly status?: number;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** A fake GitHub: answers by address, and remembers every call so tests can see what was (not) asked. */
function fakeGithub(routes: Record<string, Route>) {
  const calls: { url: string; method: string }[] = [];
  const fetchFn = (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const href = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    calls.push({ url: href, method: init?.method ?? "GET" });
    const path = href.replace("https://api.github.com", "").replace(/\?.*$/, "");
    const route = new Map(Object.entries(routes)).get(path) ?? { status: 404, body: { message: "none" } };
    return Promise.resolve(
      new Response(JSON.stringify(route.body ?? {}), {
        status: route.status ?? 200,
        ...(route.headers ? { headers: route.headers } : {}),
      }),
    );
  };
  return { calls, fetchFn };
}

const listed = (number: number, extra: Record<string, unknown> = {}) => ({
  number,
  state: "open",
  draft: false,
  merged_at: null,
  closed_at: null,
  updated_at: "2026-12-20T10:00:00Z",
  head: { ref: `feat/${String(number)}`, sha: SHA },
  title: "SECRET TITLE",
  ...extra,
});

const detail = (mergeable: boolean | null, state = "clean") => ({
  body: { mergeable, mergeable_state: state, head: { sha: SHA }, title: "SECRET" },
});
const runs = (...conclusions: (string | null)[]) => ({
  body: {
    check_runs: conclusions.map((c) => ({
      name: "SECRET CHECK NAME",
      status: c === null ? "in_progress" : "completed",
      conclusion: c,
    })),
  },
});
const statuses = (...states: string[]) => ({
  body: { statuses: states.map((state) => ({ state, context: "SECRET CTX" })) },
});

const PULLS = `/repos/${REPO}/pulls`;
const ONE = `${PULLS}/7`;
const RUNS = `/repos/${REPO}/commits/${SHA}/check-runs`;
const STATUS = `/repos/${REPO}/commits/${SHA}/status`;

function routesFor(pr: Record<string, Route>, list: unknown[] = [listed(7)]): Record<string, Route> {
  return { [PULLS]: { body: list }, ...pr };
}

const source = (fetchFn: typeof fetch, now = () => 0) =>
  githubPullRequestSource({ token: "t", fetch: fetchFn, now });

describe("reading pull request health", () => {
  it("reads only with GET, and only a clean merge and checks that passed", async () => {
    const { calls, fetchFn } = fakeGithub(
      routesFor({
        [ONE]: detail(true),
        [RUNS]: runs("success", "skipped", "neutral"),
        [STATUS]: statuses("success"),
      }),
    );
    const [record] = await source(fetchFn).list(REPO);
    expect(record?.health).toEqual({ merge: "clean", checks: "passing", readAt: 0 });
    expect(calls.every((c) => c.method === "GET")).toBe(true);
    expect(calls.map((c) => c.url.replace("https://api.github.com", "").replace(/\?.*/, ""))).toEqual([
      PULLS,
      ONE,
      RUNS,
      STATUS,
    ]);
  });

  it("never keeps a title, a check name or a log", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(true), [RUNS]: runs("failure"), [STATUS]: statuses("success") }),
    );
    const records = await source(fetchFn).list(REPO);
    expect(JSON.stringify(records)).not.toContain("SECRET");
  });

  it("reads conflicts from a dirty merge state", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(false, "dirty"), [RUNS]: runs("success"), [STATUS]: statuses() }),
    );
    expect((await source(fetchFn).list(REPO))[0]?.health?.merge).toBe("conflicts");
  });

  it("reads failing when any run failed, timed out, was cancelled or needs action, or a status failed", async () => {
    for (const bad of ["failure", "timed_out", "cancelled", "action_required"]) {
      const { fetchFn } = fakeGithub(
        routesFor({ [ONE]: detail(true), [RUNS]: runs("success", bad), [STATUS]: statuses() }),
      );
      expect((await source(fetchFn).list(REPO))[0]?.health?.checks).toBe("failing");
    }
    for (const bad of ["failure", "error"]) {
      const { fetchFn } = fakeGithub(
        routesFor({ [ONE]: detail(true), [RUNS]: runs("success"), [STATUS]: statuses(bad) }),
      );
      expect((await source(fetchFn).list(REPO))[0]?.health?.checks).toBe("failing");
    }
  });

  it("reads running when a run or a status has not finished, and failing still wins over running", async () => {
    const running = fakeGithub(
      routesFor({ [ONE]: detail(true), [RUNS]: runs("success", null), [STATUS]: statuses() }),
    );
    expect((await source(running.fetchFn).list(REPO))[0]?.health?.checks).toBe("running");
    const pending = fakeGithub(
      routesFor({ [ONE]: detail(true), [RUNS]: runs("success"), [STATUS]: statuses("pending") }),
    );
    expect((await source(pending.fetchFn).list(REPO))[0]?.health?.checks).toBe("running");
    const both = fakeGithub(
      routesFor({ [ONE]: detail(true), [RUNS]: runs("failure", null), [STATUS]: statuses() }),
    );
    expect((await source(both.fetchFn).list(REPO))[0]?.health?.checks).toBe("failing");
  });

  it("reads a repository with no checks at all as passing", async () => {
    const { fetchFn } = fakeGithub(routesFor({ [ONE]: detail(true), [RUNS]: runs(), [STATUS]: statuses() }));
    expect((await source(fetchFn).list(REPO))[0]?.health).toEqual({
      merge: "clean",
      checks: "passing",
      readAt: 0,
    });
  });

  it("keeps only whether any check is going, plus the time it looked, and keeps that time while it reuses a reading", async () => {
    let t = 1_000;
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(true), [RUNS]: runs(null, "success"), [STATUS]: statuses() }),
    );
    const reader = source(fetchFn, () => t);
    const first = (await reader.list(REPO))[0];
    expect(first?.health).toEqual({ merge: "clean", checks: "running", readAt: 1_000 });
    t = 1_000 + 60_000;
    // Within two minutes and unchanged: reused, so the time stays that of the real look.
    expect((await reader.list(REPO))[0]?.health?.readAt).toBe(1_000);
    t = 1_000 + 3 * 60_000;
    expect((await reader.list(REPO))[0]?.health?.readAt).toBe(t);
  });

  it("reads a queued run as running too", async () => {
    const queued = {
      body: { check_runs: [{ name: "SECRET", status: "queued", conclusion: null }] },
    };
    const { fetchFn } = fakeGithub(routesFor({ [ONE]: detail(true), [RUNS]: queued, [STATUS]: statuses() }));
    expect((await source(fetchFn).list(REPO))[0]?.health?.checks).toBe("running");
  });

  it("reads merge as unknown while GitHub has not worked it out", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(null, "unknown"), [RUNS]: runs("success"), [STATUS]: statuses() }),
    );
    expect((await source(fetchFn).list(REPO))[0]?.health?.merge).toBe("unknown");
  });

  it("notes checks as unreadable when only the checks are refused, and keeps the merge reading", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(false, "dirty"), [RUNS]: { status: 403 }, [STATUS]: { status: 403 } }),
    );
    const [record] = await source(fetchFn).list(REPO);
    expect(record?.health).toEqual({ merge: "conflicts", checks: "unreadable", readAt: 0 });
  });

  it("reads nothing extra for drafts, merged and closed pull requests", async () => {
    const { calls, fetchFn } = fakeGithub(
      routesFor({}, [
        listed(1, { draft: true }),
        listed(2, { state: "closed", merged_at: "2026-12-19T10:00:00Z" }),
        listed(3, { state: "closed", closed_at: "2026-12-19T10:00:00Z" }),
      ]),
    );
    const records = await source(fetchFn).list(REPO);
    expect(calls).toHaveLength(1);
    expect(records.every((r) => r.health === undefined)).toBe(true);
  });

  it("gives a pull request no health when its detail cannot be read, without failing the reading", async () => {
    const { fetchFn } = fakeGithub(routesFor({ [ONE]: { status: 502 } }));
    const records = await source(fetchFn).list(REPO);
    expect(records).toHaveLength(1);
    expect(records[0]?.health).toBeUndefined();
  });

  it("refuses an odd commit id rather than putting it in an address", async () => {
    const { calls, fetchFn } = fakeGithub(
      routesFor({ [ONE]: { body: { mergeable: true, mergeable_state: "clean", head: { sha: "../x" } } } }),
    );
    const [record] = await source(fetchFn).list(REPO);
    expect(record?.health).toBeUndefined();
    expect(calls.some((c) => c.url.includes(".."))).toBe(false);
  });
});

describe("how often health is read", () => {
  const full = { [ONE]: detail(true), [RUNS]: runs("success"), [STATUS]: statuses() };

  it("re-reads a pull request at most every two minutes unless it changed", async () => {
    let t = 0;
    const { calls, fetchFn } = fakeGithub(routesFor(full));
    const src = source(fetchFn, () => t);
    await src.list(REPO);
    const first = calls.length;
    t = 60_000;
    const again = await src.list(REPO);
    expect(calls.length).toBe(first + 1); // only the list call
    expect(again[0]?.health).toEqual({ merge: "clean", checks: "passing", readAt: 0 });
    t = 121_000;
    await src.list(REPO);
    expect(calls.length).toBe(first + 1 + 1 + 3);
  });

  it("re-reads at once when the head commit or updated time changed", async () => {
    let t = 0;
    let updated = "2026-12-20T10:00:00Z";
    const routes = routesFor(full);
    const { calls, fetchFn } = fakeGithub(routes);
    const wrapped = ((url: string | URL | Request, init?: RequestInit) => {
      if (typeof url === "string" && url.includes("/pulls?"))
        return Promise.resolve(
          new Response(JSON.stringify([listed(7, { updated_at: updated })]), { status: 200 }),
        );
      return fetchFn(url, init);
    }) as typeof fetch;
    const src = source(wrapped, () => t);
    await src.list(REPO);
    const first = calls.length;
    t = 30_000;
    updated = "2026-12-20T10:00:30Z";
    await src.list(REPO);
    expect(calls.length).toBe(first + 3);
  });

  it("asks again at the next reading while the merge is unknown", async () => {
    const t = 0;
    const { calls, fetchFn } = fakeGithub(
      routesFor({ ...{ [ONE]: detail(null, "unknown") }, [RUNS]: runs("success"), [STATUS]: statuses() }),
    );
    const src = source(fetchFn, () => t);
    await src.list(REPO);
    const first = calls.length;
    await src.list(REPO);
    expect(calls.length).toBeGreaterThan(first + 1);
  });

  it("reads at most 20 open pull requests per reading", async () => {
    const list = Array.from({ length: 25 }, (_, i) => listed(i + 1));
    const routes: Record<string, Route> = {
      [PULLS]: { body: list },
      ...Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => [`${PULLS}/${String(i + 1)}`, detail(true)]),
      ),
      [RUNS]: runs("success"),
      [STATUS]: statuses(),
    };
    const { calls, fetchFn } = fakeGithub(routes);
    const records = await source(fetchFn).list(REPO);
    expect(calls.filter((c) => /\/pulls\/\d+$/.test(c.url))).toHaveLength(20);
    expect(records.filter((r) => r.health !== undefined)).toHaveLength(20);
  });

  it("reads the newest open pull requests first when more are open than one reading may look at", async () => {
    const list = Array.from({ length: 25 }, (_, i) => listed(i + 1));
    const routes: Record<string, Route> = {
      [PULLS]: { body: list },
      ...Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => [`${PULLS}/${String(i + 1)}`, detail(true)]),
      ),
      [RUNS]: runs("success"),
      [STATUS]: statuses(),
    };
    const { fetchFn } = fakeGithub(routes);
    const records = await source(fetchFn).list(REPO);
    const read = records.filter((r) => r.health !== undefined).map((r) => r.number);
    expect(Math.min(...read)).toBe(6);
    expect(records.find((r) => r.number === 5)?.health).toBeUndefined();
    // The order the reading came in is kept for everything else that uses it.
    expect(records.map((r) => r.number)).toEqual(list.map((p) => p.number));
  });

  it("shares the cap between repositories within one pass, so the cap is one budget, not one per repository", async () => {
    const OTHER = "o/other";
    const mk = (repo: string, count: number): Record<string, Route> => ({
      [`/repos/${repo}/pulls`]: { body: Array.from({ length: count }, (_, i) => listed(i + 1)) },
      ...Object.fromEntries(
        Array.from({ length: count }, (_, i) => [`/repos/${repo}/pulls/${String(i + 1)}`, detail(true)]),
      ),
      [`/repos/${repo}/commits/${SHA}/check-runs`]: runs("success"),
      [`/repos/${repo}/commits/${SHA}/status`]: statuses(),
    });
    const { fetchFn } = fakeGithub({ ...mk(REPO, 15), ...mk(OTHER, 15) });
    const src = source(fetchFn);
    src.beginPass?.();
    const first = await src.list(REPO);
    const second = await src.list(OTHER);
    src.endPass?.();
    expect(first.filter((r) => r.health !== undefined)).toHaveLength(15);
    expect(second.filter((r) => r.health !== undefined)).toHaveLength(5);
    // A new pass gets a fresh budget.
    src.beginPass?.();
    const again = await src.list(OTHER);
    src.endPass?.();
    expect(again.filter((r) => r.health !== undefined).length).toBeGreaterThan(5);
  });

  it("shows no status for a pull request that was not read in this pass", async () => {
    const list = Array.from({ length: 22 }, (_, i) => listed(i + 1));
    const { fetchFn } = fakeGithub({
      [PULLS]: { body: list },
      ...Object.fromEntries(
        Array.from({ length: 22 }, (_, i) => [`${PULLS}/${String(i + 1)}`, detail(true)]),
      ),
      [RUNS]: runs("success"),
      [STATUS]: statuses(),
    });
    const records = await source(fetchFn).list(REPO);
    expect(records.find((r) => r.number === 1)?.health).toBeUndefined();
  });

  it("slows down to once every ten minutes when the allowance is low, and waits for the reset at zero", async () => {
    let t = 0;
    const low = { "x-ratelimit-remaining": "400", "x-ratelimit-reset": String(Math.floor(3_600_000 / 1000)) };
    const routes = routesFor({ ...full, [ONE]: { ...detail(true), headers: low } });
    const { calls, fetchFn } = fakeGithub(routes);
    const src = source(fetchFn, () => t);
    await src.list(REPO);
    const first = calls.length;
    t = 5 * 60_000;
    await src.list(REPO);
    expect(calls.length).toBe(first + 1); // no detail reads at 5 minutes
    t = 11 * 60_000;
    await src.list(REPO);
    expect(calls.length).toBeGreaterThan(first + 1 + 1);
  });

  it("makes no detail reads at all until the reset when the allowance is spent", async () => {
    let t = 0;
    const empty = { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1800" };
    const routes = routesFor({ ...full, [ONE]: { ...detail(true), headers: empty } });
    const { calls, fetchFn } = fakeGithub(routes);
    const src = source(fetchFn, () => t);
    await src.list(REPO);
    const first = calls.length;
    t = 10 * 60_000;
    await src.list(REPO);
    expect(calls.length).toBe(first + 1);
    t = 31 * 60_000;
    await src.list(REPO);
    expect(calls.length).toBeGreaterThan(first + 1 + 1);
  });
});

describe("saying why an open pull request has no status", () => {
  it("records checks-refused when only the checks are refused and there is no conflict", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(true), [RUNS]: { status: 403 }, [STATUS]: { status: 403 } }),
    );
    const [record] = await source(fetchFn).list(REPO);
    expect(record?.unread).toBe("checks-refused");
    expect(record?.health?.checks).toBe("unreadable");
  });

  it("keeps the conflicts chip and gives no reason when a conflict is read but checks are refused", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({ [ONE]: detail(false, "dirty"), [RUNS]: { status: 403 }, [STATUS]: { status: 403 } }),
    );
    const [record] = await source(fetchFn).list(REPO);
    expect(record?.unread).toBeUndefined();
  });

  it("records read-failed when the detail read fails or throws, and the other rows are untouched", async () => {
    const { fetchFn } = fakeGithub(
      routesFor(
        {
          [ONE]: { status: 502 },
          [`${PULLS}/8`]: detail(true),
          [RUNS]: runs("success"),
          [STATUS]: statuses(),
        },
        [listed(7), listed(8)],
      ),
    );
    const records = await source(fetchFn).list(REPO);
    expect(records.find((r) => r.number === 7)?.unread).toBe("read-failed");
    expect(records.find((r) => r.number === 8)?.unread).toBeUndefined();
  });

  it("records not-yet for a pull request the cap left out, and nothing for a read one", async () => {
    const list = Array.from({ length: 22 }, (_, i) => listed(i + 1));
    const { fetchFn } = fakeGithub({
      [PULLS]: { body: list },
      ...Object.fromEntries(
        Array.from({ length: 22 }, (_, i) => [`${PULLS}/${String(i + 1)}`, detail(true)]),
      ),
      [RUNS]: runs("success"),
      [STATUS]: statuses(),
    });
    const records = await source(fetchFn).list(REPO);
    expect(records.find((r) => r.number === 1)?.unread).toBe("not-yet");
    expect(records.find((r) => r.number === 22)?.unread).toBeUndefined();
  });

  it("never records a reason for a draft, merged or closed pull request", async () => {
    const { fetchFn } = fakeGithub(
      routesFor({}, [
        listed(1, { draft: true }),
        listed(2, { state: "closed", closed_at: "2026-12-19T10:00:00Z" }),
      ]),
    );
    expect((await source(fetchFn).list(REPO)).every((r) => r.unread === undefined)).toBe(true);
  });
});

describe("reading health for a pull request looked up on its own", () => {
  const routes = (): Record<string, Route> => ({
    [ONE]: { body: { ...listed(7), ...detail(true).body, head: { ref: "feat/7", sha: SHA } } },
    [RUNS]: runs("success"),
    [STATUS]: statuses(),
  });

  it("reads conflicts and checks for an open pull request", async () => {
    const { fetchFn } = fakeGithub(routes());
    const record = await source(fetchFn).get?.(REPO, 7);
    expect(record?.health).toEqual({ merge: "clean", checks: "passing", readAt: 0 });
    expect(record?.unread).toBeUndefined();
  });

  it("does not fetch the pull request's own detail twice", async () => {
    const { calls, fetchFn } = fakeGithub(routes());
    await source(fetchFn).get?.(REPO, 7);
    expect(calls.filter((c) => c.url.endsWith(`/pulls/7`))).toHaveLength(1);
  });

  it("reads nothing extra for a merged, closed or draft pull request", async () => {
    for (const extra of [
      { state: "closed", merged_at: "2026-12-19T10:00:00Z" },
      { state: "closed", closed_at: "2026-12-19T10:00:00Z" },
      { draft: true },
    ]) {
      const { calls, fetchFn } = fakeGithub({ [ONE]: { body: listed(7, extra) } });
      const record = await source(fetchFn).get?.(REPO, 7);
      expect(calls).toHaveLength(1);
      expect(record?.health).toBeUndefined();
      expect(record?.unread).toBeUndefined();
    }
  });

  it("shares the per-pass cap, and a spent cap gives not-yet", async () => {
    const list = Array.from({ length: 20 }, (_, i) => listed(i + 100));
    const { fetchFn } = fakeGithub({
      [PULLS]: { body: list },
      ...Object.fromEntries(
        Array.from({ length: 20 }, (_, i) => [`${PULLS}/${String(i + 100)}`, detail(true)]),
      ),
      ...routes(),
    });
    const src = source(fetchFn);
    src.beginPass?.();
    await src.list(REPO);
    const record = await src.get?.(REPO, 7);
    src.endPass?.();
    expect(record?.health).toBeUndefined();
    expect(record?.unread).toBe("not-yet");
  });

  it("records read-failed when the health read fails", async () => {
    const { fetchFn } = fakeGithub({
      [ONE]: { body: listed(7) },
      [RUNS]: { status: 500 },
      [STATUS]: { status: 500 },
    });
    const record = await source(fetchFn).get?.(REPO, 7);
    expect(record?.unread).toBe("read-failed");
    expect(record?.number).toBe(7);
  });
});
