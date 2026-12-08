import { describe, expect, it } from "vitest";
import { pullRequestBadge, pullRequestUrl, showMeTarget } from "./show-me.ts";

const THREAD = "cse_01ABCDEFGHJKMNPQRSTVWXYZ12";
const THREAD_URL = "https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12";
const PR = "lcnunes09/parks-and-recs#246";
const PR_URL = "https://github.com/lcnunes09/parks-and-recs/pull/246";

describe("pullRequestUrl", () => {
  it("builds the GitHub address from the repository and number alone", () => {
    expect(pullRequestUrl(PR)).toBe(PR_URL);
  });

  it.each([
    PR_URL,
    "https://evil.example/a/b/pull/1",
    "a/b#0",
    "a/b#1/../../x",
    "a b/c#1",
    "javascript:alert(1)",
    "",
  ])("never builds an address from %s", (ref) => {
    expect(pullRequestUrl(ref)).toBeUndefined();
  });
});

describe("pullRequestBadge", () => {
  it("is the short words for the badge on an entry", () => {
    expect(pullRequestBadge("lcnunes09/parks-and-recs#246")).toBe("PR 246");
  });

  it("is nothing for a look-alike", () => {
    expect(pullRequestBadge("https://x.example/a/b/pull/1")).toBeUndefined();
  });

  it("is carried on a pull request target, so every list draws the same badge", () => {
    expect(showMeTarget({ pullRequest: PR })).toMatchObject({ kind: "pull-request", badge: "PR 246" });
  });
});

describe("showMeTarget (spec: show-me-opens-pr-or-thread, Where the answer is)", () => {
  it("opens the pull request when the work is one", () => {
    expect(showMeTarget({ pullRequest: PR })).toEqual({
      kind: "pull-request",
      href: PR_URL,
      badge: "PR 246",
    });
  });

  it("opens the thread when there is no pull request", () => {
    expect(showMeTarget({ runsIn: "cloud", threadId: THREAD })).toEqual({ kind: "thread", href: THREAD_URL });
  });

  it("opens the pull request first and keeps the thread reachable when both are known", () => {
    expect(showMeTarget({ runsIn: "cloud", threadId: THREAD, pullRequest: PR })).toEqual({
      kind: "pull-request",
      href: PR_URL,
      badge: "PR 246",
      threadHref: THREAD_URL,
    });
  });

  it("opens the pull request of a session on your own computer too", () => {
    expect(showMeTarget({ runsIn: "terminal", pullRequest: PR })).toEqual({
      kind: "pull-request",
      href: PR_URL,
      badge: "PR 246",
    });
  });

  it("brings up the teammate, and says there is no link, when neither is known", () => {
    expect(showMeTarget({ runsIn: "terminal" })).toEqual({ kind: "office", note: "No link yet" });
    expect(showMeTarget({ runsIn: "cloud" })).toEqual({ kind: "office", note: "No link yet" });
  });

  it("ignores a look-alike pull request or thread, as if it were not known", () => {
    expect(
      showMeTarget({ runsIn: "cloud", threadId: "cse_x", pullRequest: "https://x.example/p/1" }),
    ).toEqual({
      kind: "office",
      note: "No link yet",
    });
  });

  it("ignores a thread id on work that does not run in the cloud", () => {
    expect(showMeTarget({ runsIn: "terminal", threadId: THREAD })).toEqual({
      kind: "office",
      note: "No link yet",
    });
  });
});
