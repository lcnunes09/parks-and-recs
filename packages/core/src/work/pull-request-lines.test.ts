import { describe, expect, it } from "vitest";
import type { PullRequestFacts } from "./open-items.ts";
import {
  allEnded,
  capLines,
  MAX_REMEMBERED_PULL_REQUESTS,
  newestFirst,
  pullRequestLines,
  pullRequestsOnBranch,
  rememberPullRequest,
} from "./pull-request-lines.ts";
import type { PullRequestHealthStatus, PullRequestRecord } from "./pull-requests.ts";

const REPO = "lcnunes09/parks-and-recs";
const ref = (n: number, repo = REPO) => `${repo}#${String(n)}`;
const rec = (number: number, state: PullRequestRecord["state"], branch = "feat/x", repo = REPO) => ({
  repo,
  number,
  branch,
  state,
});
const facts = (entries: Record<string, "open" | "merged" | "closed">): PullRequestFacts =>
  new Map(Object.entries(entries).map(([k, state]) => [k.toLowerCase(), { state }]));
const NO_HEALTH = new Map<string, PullRequestHealthStatus>();

describe("rememberPullRequest", () => {
  it("keeps two reported pull requests", () => {
    expect(rememberPullRequest([ref(246)], ref(247))).toEqual([ref(246), ref(247)]);
  });

  it("forgets the oldest when a sixth arrives", () => {
    let list: string[] = [];
    for (let n = 1; n <= 6; n += 1) list = rememberPullRequest(list, ref(n));
    expect(list).toHaveLength(MAX_REMEMBERED_PULL_REQUESTS);
    expect(list).toEqual([ref(2), ref(3), ref(4), ref(5), ref(6)]);
  });

  it("remembers the same pull request once, whatever its letter case, and counts it as the newest", () => {
    const list = rememberPullRequest([ref(1), ref(2)], ref(1).toUpperCase());
    expect(list).toHaveLength(2);
    expect(list[1]?.toLowerCase()).toBe(ref(1));
  });
});

describe("newestFirst", () => {
  it("orders by number, newest first, and does not change its input", () => {
    const input = [ref(246), ref(412), ref(300)];
    expect(newestFirst(input)).toEqual([ref(412), ref(300), ref(246)]);
    expect(input[0]).toBe(ref(246));
  });
});

describe("pullRequestsOnBranch", () => {
  it("lists every pull request on the thread's branch, open and ended", () => {
    const records = [rec(5, "merged"), rec(6, "open"), rec(7, "open", "other")];
    expect(pullRequestsOnBranch("feat/x", records).sort()).toEqual([ref(5), ref(6)]);
  });

  it("never attaches by a shared branch name", () => {
    expect(pullRequestsOnBranch("main", [rec(1, "open", "main")])).toEqual([]);
  });

  it("makes no guess when the branch spans two repositories", () => {
    expect(pullRequestsOnBranch("feat/x", [rec(1, "open"), rec(2, "open", "feat/x", "a/b")])).toEqual([]);
  });
});

describe("pullRequestLines", () => {
  it("puts open pull requests first, newest first, and counts the ended ones", () => {
    const lines = pullRequestLines(
      [ref(246), ref(247), ref(240), ref(241)],
      facts({ [ref(246)]: "open", [ref(247)]: "open", [ref(240)]: "merged", [ref(241)]: "closed" }),
      NO_HEALTH,
    );
    expect(lines.open.map((l) => l.number)).toEqual([247, 246]);
    expect(lines.merged).toBe(1);
    expect(lines.closed).toBe(1);
    expect(lines.ended.map((e) => [e.number, e.kind])).toEqual([
      [241, "closed"],
      [240, "merged"],
    ]);
  });

  it("gives each open line its own status", () => {
    const lines = pullRequestLines(
      [ref(1), ref(2)],
      facts({ [ref(1)]: "open", [ref(2)]: "open" }),
      new Map<string, PullRequestHealthStatus>([
        [ref(1), "ready"],
        [ref(2), "failing"],
      ]),
    );
    expect(lines.open.map((l) => [l.number, l.status])).toEqual([
      [2, "failing"],
      [1, "ready"],
    ]);
  });

  it("carries how far behind a Checks running reading is, for that status only", () => {
    const lines = pullRequestLines(
      [ref(1), ref(2)],
      new Map(),
      new Map<string, PullRequestHealthStatus>([
        [ref(1), "running"],
        [ref(2), "ready"],
      ]),
      () => 9,
    );
    expect(lines.open.map((l) => [l.number, l.readMinutes])).toEqual([
      [2, undefined],
      [1, 9],
    ]);
  });

  it("counts a pull request the office cannot tell about as open, with no status", () => {
    const lines = pullRequestLines([ref(9)], new Map(), NO_HEALTH);
    expect(lines.open).toHaveLength(1);
    expect(lines.open[0]?.status).toBeUndefined();
  });

  it("flags repositories only when the lines span more than one", () => {
    const one = pullRequestLines([ref(1), ref(2)], new Map(), NO_HEALTH);
    expect(one.spansRepos).toBe(false);
    const two = pullRequestLines([ref(1), ref(2, "me/relay")], new Map(), NO_HEALTH);
    expect(two.spansRepos).toBe(true);
    expect(two.open.map((l) => l.repoName)).toEqual(["relay", "parks-and-recs"]);
  });

  it("does not repeat a pull request listed twice", () => {
    expect(pullRequestLines([ref(1), ref(1).toUpperCase()], new Map(), NO_HEALTH).open).toHaveLength(1);
  });
});

describe("capLines", () => {
  const make = (open: number, merged: number, closed = 0) => {
    const refs: string[] = [];
    const f: Record<string, "open" | "merged" | "closed"> = {};
    let n = 100;
    const add = (state: "open" | "merged" | "closed", count: number) => {
      for (let i = 0; i < count; i += 1) {
        refs.push(ref(n));
        f[ref(n)] = state;
        n += 1;
      }
    };
    add("open", open);
    add("merged", merged);
    add("closed", closed);
    return pullRequestLines(refs, facts(f), NO_HEALTH);
  };

  it("shows one open line alone", () => {
    const capped = capLines(make(1, 0), false);
    expect(capped.open).toHaveLength(1);
    expect(capped.folded).toBeUndefined();
    expect(capped.tail).toBeUndefined();
  });

  it("fits two open and one merged: two lines and a folded line", () => {
    const capped = capLines(make(2, 1), false);
    expect(capped.open).toHaveLength(2);
    expect(capped.folded).toEqual({ merged: 1, closed: 0 });
    expect(capped.tail).toBeUndefined();
  });

  it("over the cap (four open, two merged): two open lines and a counted tail", () => {
    const capped = capLines(make(4, 2), false);
    expect(capped.open).toHaveLength(2);
    expect(capped.tail).toEqual({ moreOpen: 2, merged: 2, closed: 0 });
    expect(capped.folded).toBeUndefined();
  });

  it("three open and one merged is over the cap", () => {
    const capped = capLines(make(3, 1), false);
    expect(capped.tail).toEqual({ moreOpen: 1, merged: 1, closed: 0 });
  });

  it("three open and nothing ended fits", () => {
    const capped = capLines(make(3, 0), false);
    expect(capped.open).toHaveLength(3);
    expect(capped.tail).toBeUndefined();
  });

  it("shows every open line once the tail line is opened, keeping the folded line", () => {
    const capped = capLines(make(4, 2, 1), true);
    expect(capped.open).toHaveLength(4);
    expect(capped.tail).toBeUndefined();
    expect(capped.folded).toEqual({ merged: 2, closed: 1 });
  });

  it("all ended: only the folded line", () => {
    const capped = capLines(make(0, 2, 1), false);
    expect(capped.open).toHaveLength(0);
    expect(capped.folded).toEqual({ merged: 2, closed: 1 });
  });
});

describe("allEnded", () => {
  it("is true only when every known pull request has merged or closed", () => {
    const f = facts({ [ref(1)]: "merged", [ref(2)]: "closed" });
    expect(allEnded([ref(1), ref(2)], f)).toBe(true);
  });

  it("is false while one is open", () => {
    const f = facts({ [ref(1)]: "merged", [ref(2)]: "open" });
    expect(allEnded([ref(1), ref(2)], f)).toBe(false);
  });

  it("is false when one is unknown, and when there are none", () => {
    expect(allEnded([ref(1), ref(2)], facts({ [ref(1)]: "merged" }))).toBe(false);
    expect(allEnded([], new Map())).toBe(false);
  });
});

describe("the not-read reason on a line", () => {
  it("rides on an open line that has no status, never on a status or an ended line", () => {
    const facts = new Map([["o/r#3", { state: "merged" as const }]]);
    const health = new Map([["o/r#2", "ready" as const]]);
    const reasons = new Map([
      ["o/r#1", "read-failed" as const],
      ["o/r#2", "not-yet" as const],
      ["o/r#3", "not-yet" as const],
    ]);
    const unread = (key: string) => reasons.get(key);
    const lines = pullRequestLines(["o/r#1", "o/r#2", "o/r#3"], facts, health, () => undefined, unread);
    expect(lines.open.find((l) => l.number === 1)?.unread).toBe("read-failed");
    expect(lines.open.find((l) => l.number === 2)?.unread).toBeUndefined();
    expect(lines.ended).toHaveLength(1);
  });
});
