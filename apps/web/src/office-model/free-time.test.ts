import { describe, expect, it } from "vitest";
import {
  NO_FREE_TIME,
  chatIsPaused,
  countedRequests,
  askedYou,
  dayTimeWords,
  diaryOf,
  expiresWords,
  notShownWords,
  parseFreeTimeView,
  requestAgeWords,
  requestAnswerWords,
  requestsShown,
  saidWords,
  treatmentWords,
  wantsOf,
  type RequestRow,
} from "./free-time.ts";

const row = {
  agent: "sam",
  label: "Counting the ceiling tiles",
  treatment: "as_written",
  place: "on the floor",
  at: 1_000,
};

describe("parseFreeTimeView", () => {
  it("reads what the office says: the log, newest first, and how many wishes were not shown today", () => {
    expect(parseFreeTimeView({ log: [row], notShownToday: 2 })).toEqual({
      ...NO_FREE_TIME,
      log: [row],
      notShownToday: 2,
    });
  });

  it("keeps the request a wish was filed as", () => {
    const filed = { ...row, treatment: "filed_as_request", requestId: "r1" };
    expect(parseFreeTimeView({ log: [filed], notShownToday: 0 })?.log[0]?.requestId).toBe("r1");
  });

  it("drops a row it does not understand and keeps the rest", () => {
    const view = parseFreeTimeView({
      log: [row, { ...row, treatment: "shouted" }, { ...row, at: "now" }, { ...row, label: 5 }, null],
      notShownToday: 0,
    });
    expect(view?.log).toEqual([row]);
  });

  it("holds at most fifty rows and shortens nothing it is not told to", () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...row, at: i }));
    expect(parseFreeTimeView({ log: many, notShownToday: 0 })?.log).toHaveLength(50);
  });

  it("is nothing for a shape it does not know", () => {
    expect(parseFreeTimeView(undefined)).toBeUndefined();
    expect(parseFreeTimeView({ log: "x", notShownToday: 0 })).toBeUndefined();
    expect(parseFreeTimeView({ log: [], notShownToday: -1 })).toBeUndefined();
  });
});

describe("the words", () => {
  it("says in words how the office showed each entry", () => {
    expect(treatmentWords("as_written")).toBe("As written");
    expect(treatmentWords("filed_as_request")).toBe("Filed as request");
    expect(treatmentWords("not_shown")).toBe("Not shown");
  });

  it("says how many wishes were not shown today, quietly, or nothing at all", () => {
    expect(notShownWords(0)).toBeUndefined();
    expect(notShownWords(1)).toBe("1 wish was not shown today.");
    expect(notShownWords(3)).toBe("3 wishes were not shown today.");
  });

  it("starts empty", () => {
    expect(NO_FREE_TIME).toEqual({ log: [], notShownToday: 0, requests: [], wants: [], diary: [] });
  });
});

const HOUR = 3_600_000;
const NOON = new Date(2026, 11, 26, 12, 0, 0).getTime();
const request = (over: Partial<RequestRow> = {}): RequestRow => ({
  id: "r1",
  agent: "leo",
  text: "Could someone teach me to juggle?",
  state: "open",
  at: NOON - 2 * HOUR,
  openedAt: NOON - 2 * HOUR,
  ...over,
});

describe("parseFreeTimeView, the screens", () => {
  it("reads requests, wants, the diary and when the chat pause ends", () => {
    const view = parseFreeTimeView({
      log: [],
      notShownToday: 0,
      requests: [request()],
      wants: [{ agent: "leo", text: "A walk by the lake", at: 5 }],
      diary: [{ agent: "leo", label: "Coffee", count: 2, lastAt: 9, favourite: true }],
      chatPausedUntil: 77,
    });
    expect(view?.requests).toEqual([request()]);
    expect(view?.wants).toEqual([{ agent: "leo", text: "A walk by the lake", at: 5 }]);
    expect(view?.diary[0]).toMatchObject({ label: "Coffee", favourite: true });
    expect(view?.chatPausedUntil).toBe(77);
  });

  it("is quiet about what an older office does not send, and drops what does not fit", () => {
    const old = parseFreeTimeView({ log: [], notShownToday: 0 });
    expect(old).toEqual({ ...NO_FREE_TIME });
    const odd = parseFreeTimeView({
      log: [],
      notShownToday: 0,
      requests: [request({ state: "obeyed" as never }), { ...request(), id: 7 }, request({ id: "ok" })],
      wants: [{ agent: "leo", text: 5, at: 1 }],
      diary: [{ agent: "leo", label: "x", count: "many", lastAt: 1, favourite: false }],
      chatPausedUntil: "later",
    });
    expect(odd?.requests.map((r) => r.id)).toEqual(["ok"]);
    expect(odd?.wants).toEqual([]);
    expect(odd?.diary).toEqual([]);
    expect(odd?.chatPausedUntil).toBeUndefined();
  });

  it("keeps at most three wants per agent and twenty diary rows per agent", () => {
    const wants = Array.from({ length: 5 }, (_, i) => ({ agent: "leo", text: `want ${String(i)}`, at: i }));
    const diary = Array.from({ length: 25 }, (_, i) => ({
      agent: "leo",
      label: `did ${String(i)}`,
      count: 1,
      lastAt: i,
      favourite: false,
    }));
    const view = parseFreeTimeView({ log: [], notShownToday: 0, wants, diary });
    expect(wantsOf(view ?? NO_FREE_TIME, "leo")).toHaveLength(3);
    expect(diaryOf(view ?? NO_FREE_TIME, "leo")).toHaveLength(20);
  });
});

describe("a request that was snoozed once", () => {
  it("is read with its flag, and without it for a request never snoozed", () => {
    const view = parseFreeTimeView({
      log: [],
      notShownToday: 0,
      requests: [request({ snoozedBefore: true }), request({ id: "r2" })],
    });
    expect(view?.requests[0]?.snoozedBefore).toBe(true);
    expect(view?.requests[1]?.snoozedBefore).toBeUndefined();
  });
});

describe("requestsShown", () => {
  it("shows open ones, newest first, then the ones answered today, and drops older answers", () => {
    const rows = [
      request({ id: "old", at: NOON - 30 * HOUR, openedAt: NOON - 30 * HOUR }),
      request({ id: "new" }),
      request({ id: "done", state: "accepted", answeredAt: NOON - HOUR }),
      request({ id: "yesterday", state: "declined", answeredAt: NOON - 20 * HOUR }),
      request({ id: "snoozed", state: "snoozed", answeredAt: NOON - 3 * HOUR }),
    ];
    expect(requestsShown(rows, NOON).map((r) => r.id)).toEqual(["new", "old", "done", "snoozed"]);
  });

  it("an expired request stays for the day it expired", () => {
    const week = 7 * 24 * HOUR;
    const expired = request({
      id: "x",
      state: "expired",
      at: NOON - week - HOUR,
      openedAt: NOON - week - HOUR,
    });
    expect(requestsShown([expired], NOON).map((r) => r.id)).toEqual(["x"]);
    expect(requestsShown([expired], NOON + 24 * HOUR)).toEqual([]);
  });

  it("is empty, so the group is not drawn, when nothing is open or answered today", () => {
    expect(requestsShown([], NOON)).toEqual([]);
    expect(requestsShown([request({ state: "declined", answeredAt: NOON - 40 * HOUR })], NOON)).toEqual([]);
  });
});

describe("request words", () => {
  it("says how old it is and when it expires, in plain words", () => {
    expect(requestAgeWords(NOON - 30_000, NOON)).toBe("just now");
    expect(requestAgeWords(NOON - 5 * 60_000, NOON)).toBe("5 min ago");
    expect(requestAgeWords(NOON - 2 * HOUR, NOON)).toBe("2 h ago");
    expect(requestAgeWords(NOON - 26 * HOUR, NOON)).toBe("1 day ago");
    expect(requestAgeWords(NOON - 5 * 24 * HOUR, NOON)).toBe("5 days ago");
    expect(expiresWords(request({ openedAt: NOON }), NOON)).toBe("Expires in 7 days");
    expect(expiresWords(request({ openedAt: NOON - 5 * 24 * HOUR - 2 * HOUR }), NOON)).toBe(
      "Expires in 1 day",
    );
    expect(expiresWords(request({ openedAt: NOON - 7 * 24 * HOUR + HOUR }), NOON)).toBe("Expires today");
  });

  it("names the answer in words, so colour never carries it", () => {
    expect(requestAnswerWords("accepted", "Leo")).toBe("Accepted. Only your answer was recorded.");
    expect(requestAnswerWords("declined", "Leo")).toBe("Declined. Leo was told, nothing else changes.");
    expect(requestAnswerWords("snoozed", "Leo")).toBe("Snoozed, back tomorrow.");
    expect(requestAnswerWords("expired", "Leo")).toBe("Expired after 7 days with no answer.");
    expect(requestAnswerWords("open", "Leo")).toBeUndefined();
  });
});

describe("counting requests in Needs you", () => {
  const view = {
    ...NO_FREE_TIME,
    requests: [
      request(),
      request({ id: "r2", agent: "kenji" }),
      request({ id: "r3", agent: "leo", text: "A kite?" }),
      request({ id: "r4", state: "declined", answeredAt: NOON }),
    ],
  };

  it("counts nothing by default, however many are open", () => {
    expect(countedRequests(view, false)).toEqual([]);
  });

  it("counts every open request, and only those, when the owner turned it on", () => {
    expect(countedRequests(view, true).map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
  });
});

describe("chatIsPaused", () => {
  it("is true until the hour turns, then clears by itself", () => {
    const view = { ...NO_FREE_TIME, chatPausedUntil: NOON + HOUR };
    expect(chatIsPaused(view, NOON)).toBe(true);
    expect(chatIsPaused(view, NOON + HOUR)).toBe(false);
    expect(chatIsPaused(NO_FREE_TIME, NOON)).toBe(false);
  });
});

describe("when something was said or done, in words", () => {
  const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).getTime();
  const NOW_AT = at(26, 15, 0);

  it("says the time for today, 'yesterday', or how many days ago", () => {
    expect(dayTimeWords(at(26, 14, 41), NOW_AT)).toMatch(/^Today \d/);
    expect(dayTimeWords(at(25, 23, 0), NOW_AT)).toBe("Yesterday");
    expect(dayTimeWords(at(22, 9, 0), NOW_AT)).toBe("4 days ago");
    expect(saidWords(at(26, 14, 41), NOW_AT, false)).toMatch(/^Said \d/);
    expect(saidWords(at(25, 10, 0), NOW_AT, false)).toBe("Said yesterday");
  });

  it("adds 'asked you' for a want the agent also put to the owner as a request", () => {
    expect(saidWords(at(26, 14, 5), NOW_AT, true)).toMatch(/ · asked you$/);
    expect(saidWords(at(26, 14, 5), NOW_AT, false)).not.toContain("asked you");
  });
});

describe("askedYou", () => {
  const want = { agent: "leo", text: "Learn to juggle!", at: 1 };
  const view = (requests: RequestRow[]) => ({ ...NO_FREE_TIME, requests });

  it("matches a still-waiting request from the same agent for the same thing, ignoring case and punctuation", () => {
    expect(askedYou(view([request({ text: "learn to juggle" })]), want)).toBe(true);
    expect(askedYou(view([request({ text: "learn to juggle", state: "snoozed" })]), want)).toBe(true);
  });

  it("does not match another agent, another thing, or a request that was answered", () => {
    expect(askedYou(view([request({ agent: "kenji", text: "learn to juggle" })]), want)).toBe(false);
    expect(askedYou(view([request({ text: "a kite" })]), want)).toBe(false);
    expect(askedYou(view([request({ text: "learn to juggle", state: "declined" })]), want)).toBe(false);
  });
});
