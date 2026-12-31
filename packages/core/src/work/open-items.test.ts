import { describe, expect, it } from "vitest";
import { REPLY_GRACE_MS } from "../state/work-states.ts";
import {
  ARCHIVE_AFTER_MS,
  MERGE_GRACE_MS,
  STALE_ANSWER_MS,
  archiveReasonOf,
  featureCandidate,
  loneCandidate,
  openItems,
  type OpenCandidate,
  type PullRequestFacts,
} from "./open-items.ts";
import { RELEASE_GRACE_MS } from "./release-publish.ts";

const HOUR = 3_600_000;
const NOW = Date.parse("2026-12-19T12:00:00Z");
const noFacts: PullRequestFacts = new Map();

const ask = (extra: Partial<OpenCandidate> = {}): OpenCandidate => ({
  key: "a",
  waiting: true,
  lastNewsAt: NOW - HOUR,
  ...extra,
});

describe("what is settled (no clock needed)", () => {
  it("a merged pull request settles an ask", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "merged" }]]);
    expect(archiveReasonOf(ask({ pullRequest: "o/r#1" }), NOW, facts)?.reason).toBe("merged");
  });

  it("finds the pull request whatever the case of the repository in the thread's note", () => {
    const facts: PullRequestFacts = new Map([["me/library#316", { state: "merged" }]]);
    expect(archiveReasonOf(ask({ pullRequest: "Me/Library#316" }), NOW, facts)?.reason).toBe("merged");
  });

  it("a closed pull request settles an ask, and says it was not merged", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "closed" }]]);
    expect(archiveReasonOf(ask({ pullRequest: "o/r#1" }), NOW, facts)?.reason).toBe("closed");
  });

  it("an open pull request settles nothing", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "open" }]]);
    expect(archiveReasonOf(ask({ pullRequest: "o/r#1" }), NOW, facts)).toBeUndefined();
  });

  it("no facts means no claim either way", () => {
    expect(archiveReasonOf(ask({ pullRequest: "o/r#1" }), NOW, noFacts)).toBeUndefined();
  });

  it("news newer than the merge brings the work home", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "merged", at: NOW - 2 * HOUR }]]);
    expect(
      archiveReasonOf(ask({ pullRequest: "o/r#1", lastNewsAt: NOW - HOUR }), NOW, facts),
    ).toBeUndefined();
  });

  it("work that is still going is never archived by a merged pull request", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "merged" }]]);
    expect(archiveReasonOf(ask({ waiting: false, pullRequest: "o/r#1" }), NOW, facts)).toBeUndefined();
  });

  it("a quiet row with a pull request is archived by a merged pull request, but never by quiet time alone", () => {
    const merged: PullRequestFacts = new Map([["o/r#1", { state: "merged" }]]);
    const quiet = ask({ waiting: false, idle: true, pullRequest: "o/r#1", lastNewsAt: NOW - 9 * HOUR });
    expect(archiveReasonOf(quiet, NOW, merged)).toMatchObject({ reason: "merged" });
    expect(archiveReasonOf(quiet, NOW, new Map([["o/r#1", { state: "open" }]]))).toBeUndefined();
    expect(archiveReasonOf(quiet, NOW, noFacts)).toBeUndefined();
  });
});

describe("a note shortly after the merge (cleanup-gaps)", () => {
  const MIN = 60_000;
  const merged = (at: number): PullRequestFacts => new Map([["o/r#1", { state: "merged", at }]]);

  it("is a closing note: the row stays archived within the 15-minute grace", () => {
    expect(MERGE_GRACE_MS).toBe(15 * MIN);
    const found = archiveReasonOf(
      ask({ pullRequest: "o/r#1", lastNewsAt: NOW - 2 * HOUR + 10 * MIN }),
      NOW,
      merged(NOW - 2 * HOUR),
    );
    expect(found?.reason).toBe("merged");
  });

  it("counts as new work once the grace has passed", () => {
    expect(
      archiveReasonOf(
        ask({ pullRequest: "o/r#1", lastNewsAt: NOW - 2 * HOUR + 20 * MIN }),
        NOW,
        merged(NOW - 2 * HOUR),
      ),
    ).toBeUndefined();
  });

  it("applies to a pull request closed without merging too", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "closed", at: NOW - HOUR }]]);
    expect(
      archiveReasonOf(ask({ pullRequest: "o/r#1", lastNewsAt: NOW - HOUR + MIN }), NOW, facts)?.reason,
    ).toBe("closed");
  });
});

describe("a leftover ask (the injected clock decides)", () => {
  it("waits 4 hours", () => {
    expect(ARCHIVE_AFTER_MS).toBe(4 * HOUR);
  });

  it("stays home at 2 hours", () => {
    expect(archiveReasonOf(ask({ lastNewsAt: NOW - 2 * HOUR }), NOW, noFacts)).toBeUndefined();
  });

  it("is archived at 4 hours, with the time it was archived", () => {
    const found = archiveReasonOf(ask({ lastNewsAt: NOW - 4 * HOUR }), NOW, noFacts);
    expect(found).toEqual({ reason: "quiet", at: NOW, after: ARCHIVE_AFTER_MS });
  });

  it("is not archived when work goes on without an ask", () => {
    expect(
      archiveReasonOf(ask({ waiting: false, lastNewsAt: NOW - 9 * HOUR }), NOW, noFacts),
    ).toBeUndefined();
  });

  it("is not archived when the office never heard from it (no guess)", () => {
    const { lastNewsAt: _unused, ...unheard } = ask();
    expect(archiveReasonOf(unheard, NOW, noFacts)).toBeUndefined();
  });

  it("comes home as soon as the thread speaks again", () => {
    const old = ask({ lastNewsAt: NOW - 5 * HOUR });
    expect(archiveReasonOf(old, NOW, noFacts)?.reason).toBe("quiet");
    expect(archiveReasonOf({ ...old, lastNewsAt: NOW }, NOW, noFacts)).toBeUndefined();
  });
});

describe("one list of open items", () => {
  it("splits open from archived and keeps the order it was given", () => {
    const items = [
      ask({ key: "fresh" }),
      ask({ key: "old", lastNewsAt: NOW - 6 * HOUR }),
      ask({ key: "busy", waiting: false }),
    ];
    const { open, archived } = openItems(items, NOW, noFacts);
    expect(open.map((i) => i.key)).toEqual(["fresh", "busy"]);
    expect(archived.map((i) => i.item.key)).toEqual(["old"]);
    expect(archived[0]?.reason).toBe("quiet");
  });

  it("only items still waiting count", () => {
    const { open } = openItems([ask({ key: "x" }), ask({ key: "y", waiting: false })], NOW, noFacts);
    expect(open.filter((i) => i.waiting)).toHaveLength(1);
  });
});

describe("candidates from the work rows", () => {
  it("a finished step with an old pull request note is archived after 4 hours", () => {
    const feature = {
      project: "p",
      name: "f",
      steps: [{ stage: "spec" as const, seen: true, working: false, pullRequest: "o/r#1" }],
      working: [],
      waiting: "spec" as const,
      lastSeenAt: NOW - 5 * HOUR,
    };
    const candidate = featureCandidate(feature);
    expect(candidate).toMatchObject({ waiting: true, pullRequest: "o/r#1" });
    expect(openItems([candidate], NOW, noFacts).archived).toHaveLength(1);
  });

  it("a feature whose own thread is working is never waiting", () => {
    const feature = {
      project: "p",
      name: "f",
      steps: [],
      working: ["builder"],
      lastSeenAt: NOW - 9 * HOUR,
    };
    expect(featureCandidate(feature).waiting).toBe(false);
  });

  it("a thread with no role chosen is a normal thread: it does not wait on the owner", () => {
    const row = {
      project: "p",
      sessionId: "s",
      teammate: "builder",
      working: false,
      roleMissing: true as const,
      since: NOW - 9 * HOUR,
      live: { state: "idle" as const, lastEventAt: NOW - 9 * HOUR },
    };
    expect(loneCandidate(row).waiting).toBe(false);
  });
});

describe("a published release settles its row (finish-release-row-when-published)", () => {
  const PUBLISHED = NOW - 2 * HOUR;
  const replied = (extra: Partial<OpenCandidate> = {}): OpenCandidate => ({
    key: "feature:p/ship",
    waiting: false,
    lastNewsAt: PUBLISHED + 2 * 60_000,
    publishedAt: PUBLISHED,
    ...extra,
  });

  it("archives a row that only has an answer, as published, at the time of the publish", () => {
    expect(archiveReasonOf(replied(), NOW, noFacts)).toEqual({ reason: "published", at: PUBLISHED });
  });

  it("closing news within 15 minutes does not bring the row back", () => {
    const item = replied({ lastNewsAt: PUBLISHED + RELEASE_GRACE_MS });
    expect(archiveReasonOf(item, NOW, noFacts)?.reason).toBe("published");
  });

  it("news later than 15 minutes brings it home", () => {
    const item = replied({ lastNewsAt: PUBLISHED + RELEASE_GRACE_MS + 1 });
    expect(archiveReasonOf(item, NOW, noFacts)).toBeUndefined();
  });

  it("a publish wins over four quiet hours", () => {
    const item = replied({ waiting: true, lastNewsAt: NOW - 5 * HOUR, publishedAt: NOW - 5 * HOUR });
    expect(archiveReasonOf(item, NOW, noFacts)?.reason).toBe("published");
  });

  it("a merged pull request on the same row is still checked first", () => {
    const facts: PullRequestFacts = new Map([["o/r#1", { state: "merged", at: PUBLISHED - HOUR }]]);
    const item = replied({ pullRequest: "o/r#1", lastNewsAt: PUBLISHED - 2 * HOUR });
    expect(archiveReasonOf(item, NOW, facts)?.reason).toBe("merged");
  });

  it("work with no publish that is not waiting is unchanged", () => {
    expect(
      archiveReasonOf({ key: "x", waiting: false, lastNewsAt: NOW - 9 * HOUR }, NOW, noFacts),
    ).toBeUndefined();
  });

  it("a feature candidate carries the publish time", () => {
    const candidate = featureCandidate({
      project: "p",
      name: "ship",
      steps: [],
      working: [],
      lastSeenAt: 1,
      published: { version: "v1", at: PUBLISHED },
    });
    expect(candidate.publishedAt).toBe(PUBLISHED);
  });
});

describe("a row settles only when every pull request has ended (show-one-line-per-pull-request)", () => {
  const facts = (
    entries: Record<string, PullRequestFacts extends ReadonlyMap<string, infer F> ? F : never>,
  ) => new Map(Object.entries(entries)) as PullRequestFacts;

  it("stays while one pull request is open", () => {
    const f = facts({ "o/r#1": { state: "merged", at: 5 }, "o/r#2": { state: "open" } });
    expect(archiveReasonOf(ask({ pullRequests: ["o/r#1", "o/r#2"] }), NOW, f)).toBeUndefined();
  });

  it("stays while one pull request is unknown", () => {
    const f = facts({ "o/r#1": { state: "merged", at: 5 } });
    expect(archiveReasonOf(ask({ pullRequests: ["o/r#1", "o/r#2"] }), NOW, f)).toBeUndefined();
  });

  it("settles when the last open one merges, at the time of the latest end", () => {
    const f = facts({
      "o/r#1": { state: "merged", at: NOW - HOUR - 5 },
      "o/r#2": { state: "merged", at: NOW - HOUR + 9 },
    });
    expect(archiveReasonOf(ask({ pullRequests: ["o/r#1", "O/R#2"] }), NOW, f)).toEqual({
      reason: "merged",
      at: NOW - HOUR + 9,
    });
  });

  it("says closed when the last to end was closed", () => {
    const f = facts({
      "o/r#1": { state: "merged", at: NOW - HOUR - 5 },
      "o/r#2": { state: "closed", at: NOW - HOUR + 9 },
    });
    expect(archiveReasonOf(ask({ pullRequests: ["o/r#1", "o/r#2"] }), NOW, f)?.reason).toBe("closed");
  });

  it("a feature row asks every pull request, not only the current step's", () => {
    const candidate = featureCandidate({
      project: "p",
      name: "f",
      steps: [],
      working: [],
      lastSeenAt: 0,
      waiting: "spec",
      pullRequests: ["o/r#2", "o/r#1"],
    });
    expect(candidate.pullRequests).toEqual(["o/r#2", "o/r#1"]);
  });
});

describe("answered and quiet rows with no pull request leave sooner (clear-stale-rows)", () => {
  const MIN = 60_000;
  const answered = (extra: Partial<OpenCandidate> = {}): OpenCandidate =>
    ask({ needsOwner: false, answered: true, ...extra });
  const quiet = (extra: Partial<OpenCandidate> = {}): OpenCandidate =>
    ask({ waiting: false, idle: true, needsOwner: false, ...extra });

  it("keeps quiet work at 45 minutes while answered rows use REPLY_GRACE_MS (2 minutes)", () => {
    expect(STALE_ANSWER_MS).toBe(45 * MIN);
  });

  it("archives an answered row with no pull request at 2 minutes, not at 1", () => {
    expect(archiveReasonOf(answered({ lastNewsAt: NOW - 1 * MIN }), NOW, noFacts)).toBeUndefined();
    expect(archiveReasonOf(answered({ lastNewsAt: NOW - 2 * MIN }), NOW, noFacts)).toEqual({
      reason: "quiet",
      at: NOW,
      after: 2 * MIN,
    });
  });

  it("archives a quiet row with no pull request at 45 minutes, not at 44", () => {
    expect(archiveReasonOf(quiet({ lastNewsAt: NOW - 44 * MIN }), NOW, noFacts)).toBeUndefined();
    expect(archiveReasonOf(quiet({ lastNewsAt: NOW - 45 * MIN }), NOW, noFacts)?.reason).toBe("quiet");
  });

  it("keeps 4 hours for a question, an approval or a permission prompt", () => {
    const asking = ask({ needsOwner: true });
    expect(archiveReasonOf({ ...asking, lastNewsAt: NOW - 3 * HOUR }, NOW, noFacts)).toBeUndefined();
    expect(archiveReasonOf({ ...asking, lastNewsAt: NOW - 4 * HOUR }, NOW, noFacts)).toMatchObject({
      after: ARCHIVE_AFTER_MS,
    });
    // A row that does not say what it is keeps the longer period (fail closed).
    expect(archiveReasonOf(ask({ lastNewsAt: NOW - 3 * HOUR }), NOW, noFacts)).toBeUndefined();
  });

  it("never archives by quiet time alone a row that has an open pull request", () => {
    const open: PullRequestFacts = new Map([["o/r#1", { state: "open" }]]);
    expect(
      archiveReasonOf(quiet({ pullRequest: "o/r#1", lastNewsAt: NOW - 2 * HOUR }), NOW, open),
    ).toBeUndefined();
    expect(
      archiveReasonOf(answered({ pullRequest: "o/r#1", lastNewsAt: NOW - 2 * HOUR }), NOW, open),
    ).toBeUndefined();
    expect(
      archiveReasonOf(quiet({ pullRequests: ["o/r#1"], lastNewsAt: NOW - 2 * HOUR }), NOW, noFacts),
    ).toBeUndefined();
  });

  it("does not archive work that is going on, or a row never heard from", () => {
    expect(
      archiveReasonOf(
        { key: "w", waiting: false, needsOwner: false, lastNewsAt: NOW - 9 * HOUR },
        NOW,
        noFacts,
      ),
    ).toBeUndefined();
    const { lastNewsAt: _unused, ...unheard } = answered();
    expect(archiveReasonOf(unheard, NOW, noFacts)).toBeUndefined();
  });

  it("comes home when the thread speaks again", () => {
    const old = answered({ lastNewsAt: NOW - 2 * HOUR });
    expect(archiveReasonOf(old, NOW, noFacts)?.reason).toBe("quiet");
    expect(archiveReasonOf({ ...old, lastNewsAt: NOW - 1 * MIN }, NOW, noFacts)).toBeUndefined();
  });
});

describe("keeping threads with an open pull request visible", () => {
  const MIN = 60_000;
  const openFacts = new Map([
    ["o/r#10", { state: "open" as const }],
    ["o/r#11", { state: "merged" as const, at: NOW - 1 * HOUR }],
  ]);
  const allEndedFacts = new Map([
    ["o/r#10", { state: "merged" as const, at: NOW - 30 * MIN }],
    ["o/r#11", { state: "closed" as const, at: NOW - 1 * HOUR }],
  ]);

  it("keeps an answered row with an open PR visible past REPLY_GRACE_MS and STALE_ANSWER_MS", () => {
    const item = {
      key: "a",
      waiting: false,
      idle: true,
      needsOwner: false,
      answered: true,
      pullRequest: "o/r#10",
      lastNewsAt: NOW - 2 * HOUR,
    };

    expect(archiveReasonOf(item, NOW, openFacts)).toBeUndefined();
  });

  it("keeps a waiting row with an open PR visible past ARCHIVE_AFTER_MS", () => {
    const item = {
      key: "w",
      waiting: true,
      pullRequest: "o/r#10",
      lastNewsAt: NOW - 48 * HOUR,
    };

    expect(archiveReasonOf(item, NOW, openFacts)).toBeUndefined();
  });

  it("keeps a row with one merged PR and one open PR visible until all PRs end", () => {
    const item = {
      key: "m",
      waiting: true,
      pullRequests: ["o/r#11", "o/r#10"],
      lastNewsAt: NOW - 48 * HOUR,
    };

    expect(archiveReasonOf(item, NOW, openFacts)).toBeUndefined();
    expect(archiveReasonOf(item, NOW, allEndedFacts)).toEqual({
      reason: "merged",
      at: NOW - 30 * MIN,
    });
  });

  it("still archives an answered row with no PR at REPLY_GRACE_MS", () => {
    const item = {
      key: "plain",
      waiting: false,
      idle: true,
      needsOwner: false,
      answered: true,
      lastNewsAt: NOW - REPLY_GRACE_MS,
    };

    expect(archiveReasonOf(item, NOW, noFacts)).toEqual({
      reason: "quiet",
      at: NOW,
      after: REPLY_GRACE_MS,
    });
  });
});
