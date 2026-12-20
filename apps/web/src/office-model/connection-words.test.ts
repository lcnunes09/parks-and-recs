import { describe, expect, it } from "vitest";
import { reportedWords, silentWords, STATE_WORDS } from "./connection-words.ts";

const at = (h: number, m = 0, day = 17) => new Date(2026, 11, day, h, m).getTime();
const NOW = at(12, 0, 20);

describe("connection words", () => {
  it("says minutes under an hour, hours under a day, then the weekday and time in local time", () => {
    expect(reportedWords(NOW - 20_000, NOW)).toBe("Last reported just now");
    expect(reportedWords(NOW - 2 * 60_000, NOW)).toBe("Last reported 2 min ago");
    expect(reportedWords(NOW - 60 * 60_000, NOW)).toBe("Last reported 1 hour ago");
    expect(reportedWords(NOW - 3 * 3_600_000, NOW)).toBe("Last reported 3 hours ago");
    expect(reportedWords(at(8, 12, 17), NOW)).toBe("Last reported Thursday 8:12 AM");
  });

  it("names the real number of days a source has been silent, or hours under a day", () => {
    expect(silentWords(NOW - 3 * 86_400_000, NOW)).toBe("Silent for 3 days");
    expect(silentWords(NOW - 86_400_000, NOW)).toBe("Silent for 1 day");
    expect(silentWords(NOW - 5 * 3_600_000, NOW)).toBe("Silent for 5 hours");
  });

  it("has words and no colour for each of the five states", () => {
    expect(STATE_WORDS).toEqual({
      connected: "Connected",
      "not-connected": "Not connected",
      silent: "Silent",
      "never-heard": "Not heard from yet",
      "not-on-list": "Not on your list",
    });
  });
});

describe("when a project was last used", () => {
  it("says today with the time, yesterday, or the weekday", async () => {
    const { usedWords } = await import("./connection-words.ts");
    expect(usedWords(at(9, 40, 20), NOW)).toBe("Used today 9:40 AM");
    expect(usedWords(at(15, 0, 19), NOW)).toBe("Used yesterday");
    expect(usedWords(at(8, 12, 17), NOW)).toBe("Used Thursday 8:12 AM");
  });
});
