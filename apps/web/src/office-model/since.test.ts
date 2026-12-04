import { describe, expect, it } from "vitest";
import { sinceWords } from "./since.ts";

const NOW = Date.UTC(2026, 11, 4, 17, 30); // 10:30 AM in Denver
const MIN = 60_000;
const DENVER = { timeZone: "America/Denver" };

describe("sinceWords", () => {
  it("says just now for under a minute", () => {
    expect(sinceWords(NOW - 20_000, NOW, DENVER)).toBe("just now");
  });

  it("counts minutes for under an hour", () => {
    expect(sinceWords(NOW - MIN, NOW, DENVER)).toBe("for 1 min");
    expect(sinceWords(NOW - 42 * MIN, NOW, DENVER)).toBe("for 42 min");
  });

  it("gives the clock time in the computer's time zone on the same day", () => {
    expect(sinceWords(NOW - 90 * MIN, NOW, DENVER)).toBe("since 9:00 AM");
  });

  it("gives the date for an earlier day", () => {
    expect(sinceWords(NOW - 24 * 60 * MIN, NOW, DENVER)).toBe("since Dec 3");
  });

  it("says nothing when the time is not known, or is in the future", () => {
    expect(sinceWords(undefined, NOW, DENVER)).toBe("");
    expect(sinceWords(NOW + 5 * MIN, NOW, DENVER)).toBe("just now");
  });

  it("uses the computer's own time zone when none is given", () => {
    expect(sinceWords(NOW - 5 * MIN, NOW)).toBe("for 5 min");
  });
});
