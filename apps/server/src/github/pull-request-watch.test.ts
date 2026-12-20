import {
  healthByPullRequest,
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
  const changes: string[] = [];
  const watch = new PullRequestWatch({
    source,
    repos: (options.repos ?? ["o/r"]).map((repo): ReadRepo => ({ repo, source: "clone" })),
    hasToken: "token" in options ? options.token !== undefined : true,
    changed: () => changes.push("changed"),
    ...(options.found !== undefined ? { found: options.found } : {}),
    ...(options.heard !== undefined ? { heard: options.heard } : {}),
  });
  return { watch, asked, changes };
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
