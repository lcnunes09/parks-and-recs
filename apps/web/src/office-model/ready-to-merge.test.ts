import type { PullRequestReading, PullRequestRecord } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import {
  hasNewArrival,
  nextReadyList,
  pillWords,
  pullRequestUrl,
  readWords,
  readyOwners,
  readyCount,
  SHOWN_AT_FIRST,
} from "./ready-to-merge.ts";
import { tabTitle } from "./needs-you-alert.ts";

const REPO = "me/office";
const rec = (
  number: number,
  state: PullRequestRecord["state"] = "open",
  ready = true,
): PullRequestRecord => ({
  repo: REPO,
  number,
  branch: "feat/x",
  state,
  ...(state === "open" && ready ? { health: { merge: "clean" as const, checks: "passing" as const } } : {}),
});
const reading = (records: PullRequestRecord[], status: PullRequestReading["status"] = "connected") => ({
  status,
  records,
});

describe("nextReadyList: who is in the list, and the one refresh of Merged", () => {
  it("lists the ready pull requests, newest first, none merged", () => {
    const list = nextReadyList([], reading([rec(1), rec(3), rec(2, "open", false)]));
    expect(list.map((e) => [e.number, e.merged])).toEqual([
      [3, false],
      [1, false],
    ]);
    expect(readyCount(list)).toBe(2);
  });

  it("keeps a listed pull request once as Merged when it reads merged, then drops it", () => {
    const first = nextReadyList([], reading([rec(1), rec(2)]));
    const merged = nextReadyList(first, reading([rec(1, "merged"), rec(2)]));
    expect(merged.map((e) => [e.number, e.merged])).toEqual([
      [2, false],
      [1, true],
    ]);
    expect(readyCount(merged)).toBe(1);
    const after = nextReadyList(merged, reading([rec(1, "merged"), rec(2)]));
    expect(after.map((e) => e.number)).toEqual([2]);
  });

  it("drops a pull request that stops being ready or is closed without saying Merged", () => {
    const first = nextReadyList([], reading([rec(1), rec(2)]));
    const next = nextReadyList(first, reading([rec(1, "open", false), rec(2, "closed")]));
    expect(next).toEqual([]);
  });

  it("drops a pull request that is gone from the reading", () => {
    const first = nextReadyList([], reading([rec(1)]));
    expect(nextReadyList(first, reading([]))).toEqual([]);
  });

  it("fails closed: an old or not-connected reading empties the list, never last-known numbers", () => {
    const first = nextReadyList([], reading([rec(1)]));
    expect(nextReadyList(first, reading([rec(1)], "old"))).toEqual([]);
    expect(nextReadyList(first, reading([rec(1)], "not_connected"))).toEqual([]);
  });

  it("does not show Merged for a pull request that was never listed", () => {
    expect(nextReadyList([], reading([rec(1, "merged")]))).toEqual([]);
  });
});

describe("hasNewArrival", () => {
  const list = (...numbers: number[]) => nextReadyList([], reading(numbers.map((n) => rec(n))));
  it("is quiet on the first reading", () => {
    expect(hasNewArrival(undefined, list(1, 2))).toBe(false);
  });
  it("pulses when a key was not there before", () => {
    expect(hasNewArrival(new Set([`${REPO}#1`]), list(1, 2))).toBe(true);
  });
  it("is quiet when the same ones remain or one leaves", () => {
    expect(hasNewArrival(new Set([`${REPO}#1`, `${REPO}#2`]), list(1, 2))).toBe(false);
    expect(hasNewArrival(new Set([`${REPO}#1`, `${REPO}#2`]), list(1))).toBe(false);
  });
});

describe("words", () => {
  it("says how long ago the office read, honestly (read, not checks passed)", () => {
    const now = 10 * 3_600_000;
    expect(readWords(now - 20_000, now)).toBe("read just now");
    expect(readWords(now - 6 * 60_000, now)).toBe("read 6 min ago");
    expect(readWords(now - 90 * 60_000, now)).toBe("read 1 h ago");
    expect(readWords(undefined, now)).toBe("read a moment ago");
  });

  it("words the pill for desktop and phone, and says Merged when only merged ones remain", () => {
    expect(pillWords(3, false)).toBe("3 ready to merge");
    expect(pillWords(3, true)).toBe("3 ready");
    expect(pillWords(0, false)).toBe("Merged");
  });

  it("builds a GitHub address only from a valid key", () => {
    expect(pullRequestUrl(`${REPO}#12`)).toBe("https://github.com/me/office/pull/12");
    expect(pullRequestUrl('me/office#1"><script>')).toBeUndefined();
    expect(pullRequestUrl("../x#1")).toBeUndefined();
    expect(pullRequestUrl("me/office/extra#1")).toBeUndefined();
  });

  it("shows four at first", () => {
    expect(SHOWN_AT_FIRST).toBe(4);
  });
});

describe("tab title with the ready count (3.1)", () => {
  it("adds the tick and count after the needs-you count, each on its own", () => {
    expect(tabTitle(0, 3)).toBe("✓ 3 · Parks & Recs office");
    expect(tabTitle(2, 3)).toBe("(2) ✓ 3 · Parks & Recs office");
    expect(tabTitle(2, 0)).toBe("(2) Parks & Recs office");
    expect(tabTitle(0)).toBe("Parks & Recs office");
  });
});

describe("readyOwners", () => {
  const row = (title: string, key: string | undefined, extra: object = {}) => ({
    title,
    links: { ...(key === undefined ? {} : { pullRequest: { key } }), thread: `https://t/${title}` },
    ...extra,
  });
  it("names the owning thread by pull request key, open or archived, never one without a title", () => {
    const owners = readyOwners({
      groups: [
        {
          rows: [
            row("Fix main typecheck", "me/office#7"),
            row("No title", "me/office#8", { titleMissing: true }),
          ],
        },
      ],
      archived: [{ row: row("Old thread", "me/office#9") }],
    });
    expect(owners.get("me/office#7")).toEqual({
      title: "Fix main typecheck",
      thread: "https://t/Fix main typecheck",
    });
    expect(owners.get("me/office#8")).toBeUndefined();
    expect(owners.get("me/office#9")?.title).toBe("Old thread");
  });
});
