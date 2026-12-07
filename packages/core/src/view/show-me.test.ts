import { describe, expect, it } from "vitest";
import { pullRequestUrl, showMeTarget } from "./show-me.ts";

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

describe("showMeTarget (spec: show-me-opens-pr-or-thread, Where the answer is)", () => {
  it("opens the pull request when the work is one", () => {
    expect(showMeTarget({ pullRequest: PR })).toEqual({ kind: "pull-request", href: PR_URL });
  });

  it("opens the thread when there is no pull request", () => {
    expect(showMeTarget({ runsIn: "cloud", threadId: THREAD })).toEqual({ kind: "thread", href: THREAD_URL });
  });

  it("opens the pull request first and keeps the thread reachable when both are known", () => {
    expect(showMeTarget({ runsIn: "cloud", threadId: THREAD, pullRequest: PR })).toEqual({
      kind: "pull-request",
      href: PR_URL,
      threadHref: THREAD_URL,
    });
  });

  it("opens the pull request of a session on your own computer too", () => {
    expect(showMeTarget({ runsIn: "terminal", pullRequest: PR })).toEqual({
      kind: "pull-request",
      href: PR_URL,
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
