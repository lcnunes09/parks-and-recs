import { describe, expect, it } from "vitest";
import { isClick, lifeClock } from "./input.ts";

describe("isClick", () => {
  it("Dragging is not walking: only a press that moved less than 4 px is a click", () => {
    expect(isClick(0)).toBe(true);
    expect(isClick(3.9)).toBe(true);
    expect(isClick(4)).toBe(false);
    expect(isClick(40)).toBe(false);
  });
});

describe("lifeClock", () => {
  const real = () => new Date(2026, 11, 5, 15, 42, 10).getTime();

  it("uses the real clock normally", () => {
    expect(lifeClock(undefined, real)()).toBe(real());
  });

  it("holds the time of day at OFFICE_LIFE_TIME=10:00, so the design screenshots never catch the lunch rush", () => {
    const at = new Date(lifeClock("10:00", real)());

    expect([at.getHours(), at.getMinutes()]).toEqual([10, 0]);
    expect(at.toDateString()).toBe(new Date(real()).toDateString());
  });

  it("keeps moving from the held time, so walks still happen", () => {
    let ms = real();
    const clock = lifeClock("12:15", () => ms);
    const first = clock();
    ms += 5_000;

    expect(clock() - first).toBe(5_000);
  });

  it.each(["25:00", "9:7", "noon", "10:00:00", ""])("ignores a time it cannot read (%s)", (held) => {
    expect(lifeClock(held, real)()).toBe(real());
  });
});
