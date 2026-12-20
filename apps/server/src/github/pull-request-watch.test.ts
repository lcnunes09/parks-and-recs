import type { PullRequestRecord, PullRequestSource } from "@parks-and-recs/core";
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
  options: { repos?: string[]; token?: string | undefined } = {},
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
    repos: options.repos ?? ["o/r"],
    hasToken: "token" in options ? options.token !== undefined : true,
    changed: () => changes.push("changed"),
  });
  return { watch, asked, changes };
}

describe("the pull request watch", () => {
  it("is not connected, and reads nothing, with no repositories or no token", async () => {
    for (const options of [{ repos: [] }, { token: undefined }]) {
      const { watch, asked } = setup([[rec(1)]], options);
      expect(await watch.poll()).toBeGreaterThanOrEqual(WATCH_MAX_MS);
      expect(asked).toEqual([]);
      expect(watch.reading()).toEqual({ status: "not_connected", records: [] });
    }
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
    expect(watch.reading()).toEqual({ status: "connected", records: [rec(2)] });
  });

  it("falls back to not connected, and drops what it read, when the token is refused", async () => {
    const { watch, changes } = setup([[rec(1)], new GithubRefusedError(401)]);
    await watch.poll();
    await watch.poll();
    expect(watch.reading()).toEqual({ status: "not_connected", records: [] });
    expect(changes).toHaveLength(2);
  });

  it("does not say it changed when the answer is the same", async () => {
    const { watch, changes } = setup([[rec(1)]]);
    await watch.poll();
    await watch.poll();
    expect(changes).toHaveLength(1);
  });
});
