import { describe, expect, it } from "vitest";
import {
  ARCHIVE_AFTER_MS,
  MERGE_GRACE_MS,
  archiveReasonOf,
  featureCandidate,
  loneCandidate,
  openItems,
  type OpenCandidate,
  type PullRequestFacts,
} from "./open-items.ts";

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
    expect(found).toEqual({ reason: "quiet", at: NOW });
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
