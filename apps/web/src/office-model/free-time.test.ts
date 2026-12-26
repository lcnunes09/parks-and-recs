import { describe, expect, it } from "vitest";
import { NO_FREE_TIME, notShownWords, parseFreeTimeView, treatmentWords } from "./free-time.ts";

const row = {
  agent: "sam",
  label: "Counting the ceiling tiles",
  treatment: "as_written",
  place: "on the floor",
  at: 1_000,
};

describe("parseFreeTimeView", () => {
  it("reads what the office says: the log, newest first, and how many wishes were not shown today", () => {
    expect(parseFreeTimeView({ log: [row], notShownToday: 2 })).toEqual({ log: [row], notShownToday: 2 });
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
    expect(NO_FREE_TIME).toEqual({ log: [], notShownToday: 0 });
  });
});
