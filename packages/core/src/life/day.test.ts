import { describe, expect, it } from "vitest";
import { lunchRush, minuteOfDay } from "./day.ts";

describe("the lunch rush", () => {
  it.each([
    [11 * 60 + 59, 1],
    [12 * 60, 3],
    [12 * 60 + 45, 3],
    [13 * 60 + 29, 3],
    [13 * 60 + 30, 1],
    [10 * 60, 1],
  ])("at minute %i of the day, hunger drops %i times as fast", (minute, factor) => {
    expect(lunchRush(minute)).toBe(factor);
  });

  it("reads the minute of the day on the computer's own clock (local time)", () => {
    expect(minuteOfDay(new Date(2026, 11, 5, 12, 15, 30))).toBeCloseTo(12 * 60 + 15.5);
  });
});
