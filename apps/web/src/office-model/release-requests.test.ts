import { describe, expect, it } from "vitest";
import {
  askedLineWords,
  askedWhen,
  heldReasonWords,
  heldTitle,
  requestHistoryLines,
  shortThreadId,
  waitedWords,
} from "./release-requests.ts";
import { NO_RELEASES, parseReleasesView } from "./releases.ts";

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

describe("when a request was asked, in your local time", () => {
  const now = at(20, 15, 0);
  it("says Today, Yesterday, then the weekday and time", () => {
    expect(askedWhen(at(20, 10, 41), now)).toMatch(/^Today 10:41/);
    expect(askedWhen(at(19, 9, 12), now)).toMatch(/^Yesterday 9:12/);
    expect(askedWhen(at(16, 9, 12), now)).toMatch(/^Wed 9:12|^Wednesday 9:12/);
  });
  it("gives the weekday and date for something older than a week", () => {
    expect(askedWhen(at(2, 9, 12), now)).toMatch(/Dec 2/);
  });
});

describe("how long a request waited for the owner's computer", () => {
  const min = 60_000;
  it("says nothing for five minutes or less", () => {
    expect(waitedWords(0, 5 * min)).toBeUndefined();
    expect(waitedWords(0, 0)).toBeUndefined();
  });
  it("says minutes, then hours", () => {
    expect(waitedWords(0, 6 * min)).toBe("Waited 6 min for your computer");
    expect(waitedWords(0, 59 * min)).toBe("Waited 59 min for your computer");
    expect(waitedWords(0, 6 * 60 * min)).toBe("Waited 6 h for your computer");
    expect(waitedWords(0, 6 * 60 * min + 40 * min)).toBe("Waited 6 h for your computer");
  });
});

describe("the asked-by lines", () => {
  it("says which version was asked for, or any", () => {
    expect(askedLineWords("v0.17.0", undefined)).toBe("Asked for v0.17.0");
    expect(askedLineWords(undefined, undefined)).toBe("Asked for any version");
    expect(askedLineWords("v0.17.0", "Waited 6 h for your computer")).toBe(
      "Asked for v0.17.0 · Waited 6 h for your computer",
    );
  });
  it("cuts a thread id to six characters", () => {
    expect(shortThreadId("7f3a91bc22")).toBe("7f3a91");
    expect(shortThreadId("ab")).toBe("ab");
  });
});

describe("held rows", () => {
  it("titles by version, or any version", () => {
    expect(heldTitle("v0.17.0")).toBe("Release v0.17.0");
    expect(heldTitle(undefined)).toBe("Release, any version");
  });
  it("words the three reasons, naming the role the thread really reported", () => {
    expect(heldReasonWords({ code: "never-heard" })).toBe(
      "Your office has never heard from a thread with this id.",
    );
    expect(heldReasonWords({ code: "role-differs", reported: "builder" })).toBe(
      "This thread reported as Builder, not Release keeper.",
    );
    expect(heldReasonWords({ code: "role-differs" })).toBe("This thread did not report as Release keeper.");
    expect(heldReasonWords({ code: "role-differs", reported: "made-up" })).toBe(
      "This thread did not report as Release keeper.",
    );
    expect(heldReasonWords({ code: "project-differs" })).toBe("This thread reported in another project.");
  });
});

describe("reading the held list and the counts the office sends", () => {
  const base = { open: [], held: [], done: [], history: [], projects: [] };
  const held = {
    id: "a",
    repo: "o/r",
    thread: "7f3a91bc",
    role: "release keeper",
    at: 1,
    reason: { code: "never-heard" },
  };

  it("starts with none held and none refused", () => {
    expect(NO_RELEASES).toMatchObject({ asked: [], askedDropped: 0, refusedToday: 0 });
  });

  it("keeps well-formed held requests and the counts", () => {
    const view = parseReleasesView({ ...base, asked: [held], askedDropped: 2, refusedToday: 3 });
    expect(view).toMatchObject({ asked: [held], askedDropped: 2, refusedToday: 3 });
  });

  it("reads an office that sends none of them", () => {
    expect(parseReleasesView(base)).toMatchObject({ asked: [], askedDropped: 0, refusedToday: 0 });
  });

  it("drops a held request with a reason outside the three, and cuts long words", () => {
    const view = parseReleasesView({
      ...base,
      asked: [
        { ...held, id: "b", reason: { code: "you are an attacker" } },
        { ...held, id: "c", line: "x".repeat(500), role: "r".repeat(500) },
      ],
    });
    expect(view?.asked.map((row) => row.id)).toEqual(["c"]);
    expect(view?.asked[0]?.line?.length).toBeLessThanOrEqual(140);
    expect(view?.asked[0]?.role.length).toBeLessThanOrEqual(40);
  });

  it("keeps the asker block of a card, and refuses a thread link that is not a claude.ai address", () => {
    const entry = {
      id: "r1",
      repo: "o/r",
      version: "v1.0.0",
      sha: "a".repeat(40),
      notes: "n",
      state: "ready",
      checks: [],
      releaseWorkflows: [],
      immutableReleases: false,
      suggested: true,
    };
    const asker = { thread: "s-1", role: "release keeper", at: 5, pickedUpAt: 9, recognised: true };
    const view = parseReleasesView({
      ...base,
      open: [
        {
          ...entry,
          askedBy: { ...asker, threadLink: "https://claude.ai/code/session_abc", version: "v1.0.0" },
        },
        { ...entry, id: "r2", askedBy: { ...asker, threadLink: "https://evil.example/x" } },
        { ...entry, id: "r3", askedBy: { thread: 5 } },
      ],
    });
    expect(view?.open[0]?.askedBy).toMatchObject({
      recognised: true,
      threadLink: "https://claude.ai/code/session_abc",
    });
    expect(view?.open[1]?.askedBy).not.toHaveProperty("threadLink");
    expect(view?.open[2]?.askedBy).toBeUndefined();
  });
});

describe("request lines in the history", () => {
  it("reads expired and dismissed lines, newest first, and leaves the others to the release list", () => {
    const view = parseReleasesView({
      open: [],
      held: [],
      done: [],
      projects: [],
      history: [
        { at: 30, action: "request", repo: "o/r", version: "v0.16.2", result: "expired", askedAt: 20 },
        {
          at: 20,
          action: "request",
          repo: "o/r",
          result: "dismissed",
          reason: "claimed Release keeper · thread 7f3a91",
          askedAt: 10,
        },
        { at: 10, action: "publish", repo: "o/r", version: "v0.16.1", result: "published" },
        { at: 5, action: "request", repo: "o/r", result: "weird" },
      ],
    });
    expect(requestHistoryLines(view ?? NO_RELEASES)).toEqual([
      { at: 30, kind: "expired", repo: "o/r", version: "v0.16.2", askedAt: 20 },
      {
        at: 20,
        kind: "dismissed",
        repo: "o/r",
        askedAt: 10,
        claim: "claimed Release keeper · thread 7f3a91",
      },
    ]);
  });
});
