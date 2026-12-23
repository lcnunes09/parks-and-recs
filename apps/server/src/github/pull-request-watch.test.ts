import {
  healthByPullRequest,
  unreadLookup,
  readyToMergePullRequests,
  type PullRequestRecord,
  type PullRequestSource,
  type ReadRepo,
} from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { GithubRefusedError } from "./github-pull-requests.ts";
import { PullRequestWatch, WATCH_MAX_MS, WATCH_MIN_MS } from "./pull-request-watch.ts";

const rec = (number: number, state: PullRequestRecord["state"] = "open"): PullRequestRecord => ({
  repo: "o/r",
  number,
  branch: "b",
  state,
});

function setup(
  answers: Array<readonly PullRequestRecord[] | Error>,
  options: {
    repos?: string[];
    token?: string | undefined;
    found?: () => string[];
    heard?: () => string[];
    named?: () => string[];
    /** What a direct look-up answers, by "repo#number"; an Error rejects; missing means "no record". */
    lookups?: Record<string, PullRequestRecord | Error>;
  } = {},
) {
  let i = 0;
  const asked: string[] = [];
  const source: PullRequestSource = {
    list: (repo) => {
      asked.push(repo);
      const answer = answers[Math.min(i, answers.length - 1)];
      i += 1;
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer ?? []);
    },
  };
  const looked: string[] = [];
  const withGet: PullRequestSource = {
    ...source,
    get: (repo, number) => {
      const key = `${repo}#${String(number)}`;
      looked.push(key);
      const answer =
        options.lookups === undefined ? undefined : new Map(Object.entries(options.lookups)).get(key);
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
  const changes: string[] = [];
  const watch = new PullRequestWatch({
    source: withGet,
    ...(options.named !== undefined ? { named: options.named } : {}),
    repos: (options.repos ?? ["o/r"]).map((repo): ReadRepo => ({ repo, source: "clone" })),
    hasToken: "token" in options ? options.token !== undefined : true,
    changed: () => changes.push("changed"),
    ...(options.found !== undefined ? { found: options.found } : {}),
    ...(options.heard !== undefined ? { heard: options.heard } : {}),
  });
  return { watch, asked, changes, looked };
}

describe("the pull request watch", () => {
  it("is not connected, and reads nothing, with no repositories or no token", async () => {
    for (const options of [{ repos: [] }, { token: undefined }]) {
      const { watch, asked } = setup([[rec(1)]], options);
      expect(await watch.poll()).toBeGreaterThanOrEqual(WATCH_MAX_MS);
      expect(asked).toEqual([]);
      expect(watch.reading()).toMatchObject({ status: "not_connected", records: [] });
    }
  });

  it("says which repositories it reads, and that it has no token, so a window can explain what is missing", async () => {
    const none = setup([[rec(1)]], { token: undefined });
    expect(none.watch.reading()).toMatchObject({
      hasToken: false,
      repos: [{ repo: "o/r", state: "not-yet" }],
    });
    const { watch } = setup([[rec(1)]], { repos: ["o/r", "o/s"] });
    await watch.poll();
    expect(watch.reading()).toMatchObject({
      hasToken: true,
      repos: [
        { repo: "o/r", source: "clone", state: "read" },
        { repo: "o/s", source: "clone", state: "read" },
      ],
    });
  });

  it("marks only the repository the token cannot see, and keeps reading the others", async () => {
    const source: PullRequestSource = {
      list: (repo) =>
        repo === "o/s" ? Promise.reject(new GithubRefusedError(404)) : Promise.resolve([rec(1)]),
    };
    const watch = new PullRequestWatch({
      source,
      repos: [
        { repo: "o/r", source: "clone" },
        { repo: "o/s", source: "added" },
      ],
      hasToken: true,
      changed: () => undefined,
    });
    await watch.poll();
    expect(watch.reading().status).toBe("connected");
    expect(watch.reading().records).toEqual([rec(1)]);
    expect(watch.reading().repos).toEqual([
      { repo: "o/r", source: "clone", state: "read" },
      { repo: "o/s", source: "added", state: "refused" },
    ]);
  });

  it("reads each listed repository and says it is connected", async () => {
    const { watch, asked } = setup([[rec(1)]], { repos: ["o/r", "o/s"] });
    await watch.poll();
    expect(asked).toEqual(["o/r", "o/s"]);
    expect(watch.reading().status).toBe("connected");
    expect(watch.reading().records).toHaveLength(2);
  });

  it("waits a minute at first, then longer while nothing changes, up to ten minutes", async () => {
    const { watch } = setup([[rec(1)]]);
    const waits: number[] = [];
    for (let n = 0; n < 8; n += 1) waits.push(await watch.poll());
    expect(waits[0]).toBe(WATCH_MIN_MS);
    expect(waits[1]).toBe(2 * WATCH_MIN_MS);
    expect(waits.at(-1)).toBe(WATCH_MAX_MS);
  });

  it("goes back to a minute when something changes, and tells the windows", async () => {
    const { watch, changes } = setup([[rec(1)], [rec(1)], [rec(1, "merged")]]);
    await watch.poll();
    await watch.poll();
    const wait = await watch.poll();
    expect(wait).toBe(WATCH_MIN_MS);
    expect(changes).toHaveLength(2);
  });

  it("keeps the last good answer, and marks it old after three failures in a row", async () => {
    const { watch } = setup([[rec(1)], new Error("down")]);
    await watch.poll();
    await watch.poll();
    await watch.poll();
    expect(watch.reading().status).toBe("connected");
    await watch.poll();
    expect(watch.reading().status).toBe("old");
    expect(watch.reading().records).toHaveLength(1);
  });

  it("recovers after a good answer", async () => {
    const { watch } = setup([new Error("x"), new Error("x"), new Error("x"), [rec(2)]]);
    await watch.poll();
    await watch.poll();
    await watch.poll();
    expect(watch.reading().status).toBe("old");
    await watch.poll();
    expect(watch.reading()).toMatchObject({ status: "connected", records: [rec(2)] });
  });

  it("falls back to not connected, and drops what it read, when the token is refused", async () => {
    const { watch, changes } = setup([[rec(1)], new GithubRefusedError(401)]);
    await watch.poll();
    await watch.poll();
    expect(watch.reading()).toMatchObject({ status: "not_connected", records: [] });
    expect(watch.reading().repos).toEqual([{ repo: "o/r", source: "clone", state: "refused" }]);
    expect(changes).toHaveLength(2);
  });

  it("does not say it changed when the answer is the same", async () => {
    const { watch, changes } = setup([[rec(1)]]);
    await watch.poll();
    await watch.poll();
    expect(changes).toHaveLength(1);
  });

  it("tells which repositories were found on this computer but are not read, never one already read", () => {
    const { watch } = setup([[]], { repos: ["me/office"], found: () => ["ME/Office", "acme/hub"] });
    expect(watch.reading().found).toEqual(["acme/hub"]);
  });

  it("says nothing about found repositories when it is not told to look", () => {
    expect(setup([[]]).watch.reading().found).toBeUndefined();
  });

  describe("says whether it works and why not, in plain words", () => {
    it("names the missing token or repositories before any read", () => {
      expect(setup([[]], { token: undefined }).watch.reading().problem).toBe("no-token");
      expect(setup([[]], { repos: [] }).watch.reading().problem).toBe("no-repos");
      expect(setup([[]]).watch.reading().problem).toBeUndefined();
    });

    it("keeps when it last checked, and no problem after a good read", async () => {
      const { watch } = setup([[rec(1)]]);
      await watch.poll();
      expect(watch.reading()).toMatchObject({ status: "connected" });
      expect(typeof watch.reading().checkedAt).toBe("number");
      expect(watch.reading().problem).toBeUndefined();
    });

    it("says the token cannot see the repositories when every one is refused", async () => {
      const { watch } = setup([new GithubRefusedError(404)]);
      await watch.poll();
      expect(watch.reading()).toMatchObject({ problem: "refused" });
      expect(typeof watch.reading().checkedAt).toBe("number");
    });

    it("says GitHub could not be reached after a failed read", async () => {
      const { watch } = setup([new Error("offline")]);
      await watch.poll();
      expect(watch.reading()).toMatchObject({ problem: "unreachable" });
    });
  });

  describe("pull request health (show-pull-request-health)", () => {
    const withHealth = (
      number: number,
      health: NonNullable<PullRequestRecord["health"]>,
      repo = "o/r",
    ): PullRequestRecord => ({ ...rec(number), repo, health });

    it("hands the health of each record to windows and tells them when it changes", async () => {
      const { watch, changes } = setup([
        [withHealth(1, { merge: "clean", checks: "running" })],
        [withHealth(1, { merge: "clean", checks: "passing" })],
      ]);
      await watch.poll();
      const first = changes.length;
      await watch.poll();
      expect(changes.length).toBe(first + 1);
      expect(watch.reading().records[0]?.health).toEqual({ merge: "clean", checks: "passing" });
    });

    it("names the repositories where checks cannot be read, and none when they can", async () => {
      const { watch } = setup([
        [
          withHealth(1, { merge: "conflicts", checks: "unreadable" }),
          withHealth(2, { merge: "clean", checks: "unreadable" }),
        ],
      ]);
      await watch.poll();
      expect(watch.reading().checksUnreadable).toEqual(["o/r"]);
      const fine = setup([[withHealth(1, { merge: "clean", checks: "passing" })]]);
      await fine.watch.poll();
      expect(fine.watch.reading().checksUnreadable).toBeUndefined();
    });

    it("clears the statuses once a reading says the pull request is different or gone", async () => {
      const { watch } = setup([
        [withHealth(1, { merge: "conflicts", checks: "failing" })],
        [rec(1, "merged")],
      ]);
      await watch.poll();
      await watch.poll();
      expect(watch.reading().records[0]?.health).toBeUndefined();
    });

    it("shows no status from a reading that went old", async () => {
      const { watch } = setup([
        [withHealth(1, { merge: "clean", checks: "passing" })],
        new Error("down"),
        new Error("down"),
        new Error("down"),
      ]);
      await watch.poll();
      for (let i = 0; i < 3; i += 1) await watch.poll();
      const reading = watch.reading();
      expect(reading.status).toBe("old");
      expect(healthByPullRequest(reading).size).toBe(0);
    });
  });
});

describe("repositories heard from notes (cleanup-gaps)", () => {
  const other = (number: number, state: PullRequestRecord["state"] = "open"): PullRequestRecord => ({
    repo: "me/next-game",
    number,
    branch: "b",
    state,
  });

  it("reads a repository seen only in notes, read-only, and says it came from notes", async () => {
    const { watch, asked } = setup([[other(316, "merged")]], {
      repos: ["o/r"],
      heard: () => ["me/next-game"],
    });
    await watch.poll();
    expect(asked).toEqual(["o/r", "me/next-game"]);
    expect(watch.reading().repos).toEqual([
      { repo: "o/r", source: "clone", state: "read" },
      { repo: "me/next-game", source: "notes", state: "read" },
    ]);
    expect(watch.reading().records.some((r) => r.repo === "me/next-game" && r.state === "merged")).toBe(true);
  });

  it("reads it even when no repository is saved, as long as there is a token", async () => {
    const { watch, asked } = setup([[other(1)]], { repos: [], heard: () => ["me/next-game"] });
    await watch.poll();
    expect(asked).toEqual(["me/next-game"]);
    expect(watch.reading()).toMatchObject({ status: "connected" });
    expect(watch.reading().problem).toBeUndefined();
  });

  it("never reads a repository twice, whatever the case, and keeps the saved source", async () => {
    const { watch, asked } = setup([[rec(1)]], { repos: ["o/r"], heard: () => ["O/R", "o/r"] });
    await watch.poll();
    expect(asked).toEqual(["o/r"]);
    expect(watch.reading().repos).toEqual([{ repo: "o/r", source: "clone", state: "read" }]);
  });

  it("drops anything that is not a plain owner/name, so no odd text reaches a GitHub address", async () => {
    const { watch, asked } = setup([[rec(1)]], {
      repos: ["o/r"],
      heard: () => ["../etc/passwd", "a/b/c", "x y/z", "me/ok"],
    });
    await watch.poll();
    expect(asked).toEqual(["o/r", "me/ok"]);
  });

  it("reads at most a handful of heard repositories", async () => {
    const many = Array.from({ length: 40 }, (_, i) => `me/repo-${String(i)}`);
    const { watch, asked } = setup([[rec(1)]], { repos: ["o/r"], heard: () => many });
    await watch.poll();
    expect(asked.length).toBeLessThanOrEqual(1 + 10);
  });

  it("reads nothing without a token, even for heard repositories", async () => {
    const { watch, asked } = setup([[rec(1)]], { repos: [], token: undefined, heard: () => ["me/x"] });
    await watch.poll();
    expect(asked).toEqual([]);
    expect(watch.reading().problem).toBe("no-token");
  });
});

describe("one pass over every repository", () => {
  it("opens a pass before the first repository and closes it after the last, even when one fails", async () => {
    const log: string[] = [];
    const source: PullRequestSource = {
      beginPass: () => log.push("begin"),
      endPass: () => log.push("end"),
      list: (repo) => {
        log.push(repo);
        return repo === "o/b" ? Promise.reject(new Error("down")) : Promise.resolve([]);
      },
    };
    const watch = new PullRequestWatch({
      source,
      repos: [
        { repo: "o/a", source: "clone" },
        { repo: "o/b", source: "clone" },
      ],
      hasToken: true,
      changed: () => undefined,
    });
    await watch.poll();
    expect(log).toEqual(["begin", "o/a", "o/b", "end"]);
  });
});

describe("looking up old pull requests the list no longer shows (clear-stale-rows)", () => {
  const old = (number: number, state: PullRequestRecord["state"] = "merged"): PullRequestRecord => ({
    repo: "o/r",
    number,
    branch: "b",
    state,
    ...(state === "merged" ? { at: 1000 } : {}),
  });

  it("looks up a named pull request that the list does not hold, and keeps the merged fact", async () => {
    const { watch, looked } = setup([[rec(500)]], {
      named: () => ["o/r#12"],
      lookups: { "o/r#12": old(12) },
    });
    await watch.poll();
    expect(looked).toEqual(["o/r#12"]);
    expect(watch.reading().records.map((r) => [r.number, r.state])).toEqual([
      [500, "open"],
      [12, "merged"],
    ]);
    // Merged never changes: it is not asked again while a row still names it.
    await watch.poll();
    expect(looked).toEqual(["o/r#12"]);
  });

  it("does not look up a pull request the list already holds, or one in a repository it does not read", async () => {
    const { watch, looked } = setup([[rec(12, "merged")]], { named: () => ["o/r#12", "x/y#3"] });
    await watch.poll();
    expect(looked).toEqual([]);
  });

  it("reads the case of the repository name as written, so a differently cased note is still found", async () => {
    const { watch, looked } = setup([[rec(500)]], {
      named: () => ["O/R#12"],
      lookups: { "o/r#12": old(12) },
    });
    await watch.poll();
    expect(looked).toEqual(["o/r#12"]);
  });

  it("looks up at most 10 per pass, oldest first, and does the rest next pass", async () => {
    const numbers = Array.from({ length: 13 }, (_, i) => i + 1);
    const lookups = Object.fromEntries(numbers.map((n) => [`o/r#${String(n)}`, old(n)]));
    const { watch, looked } = setup([[rec(500)]], {
      named: () => numbers.map((n) => `o/r#${String(n)}`).reverse(),
      lookups,
    });
    await watch.poll();
    expect(looked).toEqual(numbers.slice(0, 10).map((n) => `o/r#${String(n)}`));
    await watch.poll();
    expect(looked.slice(10)).toEqual(["o/r#11", "o/r#12", "o/r#13"]);
    expect(watch.reading().records.filter((r) => r.state === "merged")).toHaveLength(13);
  });

  it("makes no claim when the look-up fails or finds nothing, and the reading stays connected", async () => {
    const { watch } = setup([[rec(500)]], {
      named: () => ["o/r#12", "o/r#13"],
      lookups: { "o/r#12": new Error("network") },
    });
    await watch.poll();
    expect(watch.reading().status).toBe("connected");
    expect(watch.reading().records.map((r) => r.number)).toEqual([500]);
  });

  it("asks again next pass after a failure, and re-reads one that was still open until it ends", async () => {
    const lookups: Record<string, PullRequestRecord | Error> = { "o/r#12": old(12, "open") };
    const { watch, looked } = setup([[rec(500)]], { named: () => ["o/r#12"], lookups });
    await watch.poll();
    await watch.poll();
    expect(looked).toEqual(["o/r#12", "o/r#12"]);
    lookups["o/r#12"] = old(12, "merged");
    await watch.poll();
    await watch.poll();
    expect(looked).toHaveLength(3);
    expect(watch.reading().records.find((r) => r.number === 12)?.state).toBe("merged");
  });

  it("forgets a look-up once no row names the pull request any more", async () => {
    let named = ["o/r#12"];
    const { watch } = setup([[rec(500)]], { named: () => named, lookups: { "o/r#12": old(12) } });
    await watch.poll();
    named = [];
    await watch.poll();
    expect(watch.reading().records.map((r) => r.number)).toEqual([500]);
  });

  it("does nothing when the source cannot look up one pull request", async () => {
    const watch = new PullRequestWatch({
      source: { list: () => Promise.resolve([rec(500)]) },
      repos: [{ repo: "o/r", source: "clone" }],
      hasToken: true,
      named: () => ["o/r#12"],
      changed: () => undefined,
    });
    await watch.poll();
    expect(watch.reading().records.map((r) => r.number)).toEqual([500]);
  });

  it("does not look up in a repository the token cannot see", async () => {
    const { watch, looked } = setup([new GithubRefusedError(403)], {
      named: () => ["o/r#12"],
      lookups: { "o/r#12": old(12) },
    });
    await watch.poll();
    expect(looked).toEqual([]);
  });

  it("does not let pull requests that can never be read use up the cap for good", async () => {
    const missing = Array.from({ length: 10 }, (_, i) => `o/r#${String(i + 1)}`);
    const { watch, looked } = setup([[rec(500)]], {
      named: () => [...missing, "o/r#99"],
      lookups: { "o/r#99": old(99) },
    });
    await watch.poll();
    expect(looked).toEqual(missing);
    await watch.poll();
    expect(looked[10]).toBe("o/r#99");
    expect(watch.reading().records.some((r) => r.number === 99)).toBe(true);
  });

  it("tries a missed pull request again after a back-off that grows, and stops asking forgotten ones", async () => {
    let named = ["o/r#1"];
    const { watch, looked } = setup([[rec(500)]], { named: () => named });
    for (let i = 0; i < 8; i += 1) await watch.poll();
    // Passes 1, 2, 4 and 8 (1 wait, then 2, then 4 ...).
    expect(looked).toHaveLength(4);
    named = [];
    await watch.poll();
    expect(looked).toHaveLength(4);
  });

  it("never keeps an old status for a looked-up pull request when a later look-up fails", async () => {
    const readyOne: PullRequestRecord = {
      ...rec(12),
      health: { merge: "clean", checks: "passing" },
    };
    const lookups: Record<string, PullRequestRecord | Error> = { "o/r#12": readyOne };
    const { watch } = setup([[rec(500)]], { named: () => ["o/r#12"], lookups });
    await watch.poll();
    expect(healthByPullRequest(watch.reading()).get("o/r#12")).toBe("ready");
    // The next look-up gives nothing (allowance spent, refusal or network): the old "ready" must go.
    delete lookups["o/r#12"];
    await watch.poll();
    const after = watch.reading().records.find((r) => r.number === 12);
    expect(healthByPullRequest(watch.reading()).has("o/r#12")).toBe(false);
    expect(readyToMergePullRequests(watch.reading())).toEqual([]);
    expect(after?.health).toBeUndefined();
    expect(after?.unread).toBe("read-failed");
  });

  it("marks a known open look-up not read yet when this pass did not reach it", async () => {
    const readyOne: PullRequestRecord = { ...rec(12), health: { merge: "clean", checks: "passing" } };
    const lookups: Record<string, PullRequestRecord | Error> = { "o/r#12": readyOne };
    const { watch } = setup([[rec(500)]], { named: () => ["o/r#12"], lookups });
    await watch.poll();
    // A pass that cannot reach it (back-off after a miss) must not leave the earlier reading standing.
    delete lookups["o/r#12"];
    await watch.poll();
    await watch.poll();
    expect(healthByPullRequest(watch.reading()).has("o/r#12")).toBe(false);
    expect(watch.reading().records.find((r) => r.number === 12)?.unread).toBeDefined();
  });
});

describe("one repository failing does not hide the others (keep-github-reading-per-repository)", () => {
  const inRepo = (
    repo: string,
    number: number,
    state: PullRequestRecord["state"] = "open",
  ): PullRequestRecord => ({
    repo,
    number,
    branch: "b",
    state,
  });

  /** A source that answers each repository by name; an Error rejects, so one repository can fail on its own. */
  function twoRepos(answers: Record<string, readonly PullRequestRecord[] | Error>) {
    const source: PullRequestSource = {
      list: (repo) => {
        // eslint-disable-next-line security/detect-object-injection -- test table
        const answer = answers[repo] ?? [];
        return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
      },
    };
    const watch = new PullRequestWatch({
      source,
      repos: ["me/office", "me/game"].map((repo): ReadRepo => ({ repo, source: "clone" })),
      hasToken: true,
      changed: () => undefined,
    });
    return { watch, answers };
  }

  it("keeps the reading connected and every other repository's records while one repository keeps failing", async () => {
    const { watch } = twoRepos({
      "me/office": [inRepo("me/office", 1)],
      "me/game": new Error("down"),
    });
    for (let i = 0; i < 5; i += 1) await watch.poll();
    const reading = watch.reading();
    expect(reading.status).toBe("connected");
    expect(reading.records).toEqual([inRepo("me/office", 1)]);
    expect(reading.repos).toEqual([
      { repo: "me/office", source: "clone", state: "read" },
      { repo: "me/game", source: "clone", state: "unreachable" },
    ]);
    // The reading as a whole works, so no "could not reach GitHub" headline: the repository's own line says it.
    expect(reading.problem).toBeUndefined();
  });

  it("marks the failing repository only after three failures in a row, and keeps its last good records until then", async () => {
    const answers: Record<string, readonly PullRequestRecord[] | Error> = {
      "me/office": [inRepo("me/office", 1)],
      "me/game": [inRepo("me/game", 7)],
    };
    const { watch } = twoRepos(answers);
    await watch.poll();
    answers["me/game"] = new Error("down");
    await watch.poll();
    await watch.poll();
    expect(watch.reading().repos?.map((r) => r.state)).toEqual(["read", "read"]);
    expect(watch.reading().records).toHaveLength(2);
    await watch.poll();
    expect(watch.reading().repos?.map((r) => r.state)).toEqual(["read", "unreachable"]);
    // What the failing repository once said is not trusted any more: only the healthy one speaks.
    expect(watch.reading().records).toEqual([inRepo("me/office", 1)]);
  });

  it("brings a failing repository back as soon as it answers", async () => {
    const answers: Record<string, readonly PullRequestRecord[] | Error> = {
      "me/office": [inRepo("me/office", 1)],
      "me/game": new Error("down"),
    };
    const { watch } = twoRepos(answers);
    for (let i = 0; i < 3; i += 1) await watch.poll();
    answers["me/game"] = [inRepo("me/game", 7)];
    await watch.poll();
    expect(watch.reading()).toMatchObject({ status: "connected" });
    expect(watch.reading().problem).toBeUndefined();
    expect(watch.reading().repos?.map((r) => r.state)).toEqual(["read", "read"]);
    expect(watch.reading().records).toHaveLength(2);
  });

  it("goes old only when every repository that is not refused keeps failing", async () => {
    const { watch } = twoRepos({ "me/office": new Error("down"), "me/game": new Error("down") });
    for (let i = 0; i < 3; i += 1) await watch.poll();
    expect(watch.reading().status).toBe("old");
  });

  it("still drops a refused repository on its own, next to one that keeps failing", async () => {
    const { watch } = twoRepos({
      "me/office": new GithubRefusedError(404),
      "me/game": [inRepo("me/game", 7)],
    });
    await watch.poll();
    expect(watch.reading().status).toBe("connected");
    expect(watch.reading().repos?.map((r) => r.state)).toEqual(["refused", "read"]);
    expect(watch.reading().records).toEqual([inRepo("me/game", 7)]);
  });

  it("says a pull request of the failing repository could not be read, and the others are as before", async () => {
    const { watch } = twoRepos({
      "me/office": [inRepo("me/office", 1)],
      "me/game": new Error("down"),
    });
    for (let i = 0; i < 3; i += 1) await watch.poll();
    const unread = unreadLookup(watch.reading());
    expect(unread("me/game#7")).toBe("read-failed");
    expect(unread("me/office#99")).toBe("not-yet");
  });
});
