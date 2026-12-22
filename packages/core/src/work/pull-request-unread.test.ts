import { describe, expect, it } from "vitest";
import {
  unreadWords,
  type PullRequestUnreadReason,
  unreadLookup,
  unreadCount,
  pullRequestUnread,
  readyToMergePullRequests,
  type PullRequestReading,
  type PullRequestRecord,
} from "./pull-requests.ts";

const REPO = "o/r";
const open = (number: number, extra: Partial<PullRequestRecord> = {}): PullRequestRecord => ({
  repo: REPO,
  number,
  branch: `feat/${String(number)}`,
  state: "open",
  ...extra,
});
const reading = (
  records: PullRequestRecord[],
  extra: Partial<PullRequestReading> = {},
): PullRequestReading => ({ status: "connected", records, ...extra });

describe("why an open pull request has no status", () => {
  it("gives the reason the reader recorded", () => {
    expect(pullRequestUnread(open(1, { unread: "read-failed" }))).toBe("read-failed");
    expect(pullRequestUnread(open(1, { unread: "not-yet" }))).toBe("not-yet");
  });

  it("says the token cannot read checks, unless a conflict already gives a chip", () => {
    const health = { merge: "clean", checks: "unreadable" } as const;
    expect(pullRequestUnread(open(1, { health }))).toBe("checks-refused");
    expect(pullRequestUnread(open(1, { health: { ...health, merge: "conflicts" } }))).toBeUndefined();
  });

  it("says nothing for a pull request that has a status", () => {
    const health = { merge: "clean", checks: "passing" } as const;
    expect(pullRequestUnread(open(1, { health }))).toBeUndefined();
    expect(pullRequestUnread(open(1, { health: { merge: "clean", checks: "failing" } }))).toBeUndefined();
  });

  it("says nothing for a draft, merged or closed pull request", () => {
    for (const state of ["draft", "merged", "closed"] as const)
      expect(pullRequestUnread(open(1, { state, unread: "not-yet" }))).toBeUndefined();
  });

  it("an open pull request with no reading at all is not read yet", () => {
    expect(pullRequestUnread(open(1))).toBe("not-yet");
  });

  it("has exactly four fixed sentences", () => {
    const reasons: PullRequestUnreadReason[] = ["repo-refused", "checks-refused", "read-failed", "not-yet"];
    expect(reasons.map(unreadWords)).toEqual([
      "The read token cannot see this repository.",
      "The read token cannot read checks.",
      "Reading this pull request failed. The office will try again.",
      "Not read yet. It is next in line.",
    ]);
  });
});

describe("unreadLookup", () => {
  it("finds a reason by lower-case reference and covers a repository the token cannot see", () => {
    const r = reading([open(1, { unread: "read-failed" })], {
      repos: [
        { repo: REPO, source: "clone", state: "read" },
        { repo: "Me/Other", source: "added", state: "refused" },
      ],
    });
    const find = unreadLookup(r);
    expect(find("o/r#1")).toBe("read-failed");
    expect(find("me/other#9")).toBe("repo-refused");
    expect(find("o/r#5")).toBeUndefined();
  });

  it("gives nothing for a merged or closed pull request", () => {
    expect(unreadLookup(reading([open(2, { state: "merged" })]))("o/r#2")).toBeUndefined();
  });

  it("gives nothing from a reading that is old or not connected, except a refused repository", () => {
    const r = reading([open(1, { unread: "not-yet" })], {
      status: "old",
      repos: [{ repo: "x/y", source: "clone", state: "refused" }],
    });
    expect(unreadLookup(r)("o/r#1")).toBeUndefined();
    expect(unreadLookup(r)("x/y#3")).toBe("repo-refused");
  });
});

describe("ready to merge counts only read pull requests", () => {
  const ready = { merge: "clean", checks: "passing" } as const;
  it("counts the unread ones separately and never as ready", () => {
    const r = reading([
      open(1, { health: ready }),
      open(2, { unread: "not-yet" }),
      open(3, { health: { merge: "clean", checks: "unreadable" } }),
      open(4, { state: "draft" }),
    ]);
    expect(readyToMergePullRequests(r).map((e) => e.number)).toEqual([1]);
    expect(unreadCount(r)).toBe(2);
  });

  it("counts none from a reading that cannot be trusted", () => {
    expect(unreadCount(reading([open(1)], { status: "old" }))).toBe(0);
  });
});
