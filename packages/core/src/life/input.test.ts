import { describe, expect, it } from "vitest";
import { isClick, lifeClock, lifeSeed } from "./input.ts";

describe("isClick", () => {
  it("Dragging is not walking: only a press that moved less than 4 px is a click", () => {
    expect(isClick(0)).toBe(true);
    expect(isClick(3.9)).toBe(true);
    expect(isClick(4)).toBe(false);
    expect(isClick(40)).toBe(false);
  });
});

describe("lifeSeed", () => {
  it("uses a whole-number life-seed from the address, so screenshots can repeat a day", () => {
    expect(lifeSeed("?life-seed=7", 123)).toBe(7);
  });

  it("falls back to the given seed (the page-load time) for anything else", () => {
    for (const search of [
      "",
      "?other=1",
      "?life-seed=",
      "?life-seed=abc",
      "?life-seed=1.5",
      "?life-seed=-3",
    ]) {
      expect(lifeSeed(search, 123)).toBe(123);
    }
  });
});

describe("lifeClock", () => {
  const real = () => new Date(2026, 11, 5, 15, 42, 10).getTime();

  it("uses the real clock normally", () => {
    expect(lifeClock("", real)()).toBe(real());
  });

  it("holds the time of day at `?life-time=10:00`, so the design screenshots never catch the lunch rush", () => {
    const at = new Date(lifeClock("?life-seed=1&life-time=10:00", real)());

    expect([at.getHours(), at.getMinutes()]).toEqual([10, 0]);
    expect(at.toDateString()).toBe(new Date(real()).toDateString());
  });

  it("keeps moving from the held time, so walks still happen", () => {
    let ms = real();
    const clock = lifeClock("?life-time=12:15", () => ms);
    const first = clock();
    ms += 5_000;

    expect(clock() - first).toBe(5_000);
  });

  it.each(["?life-time=25:00", "?life-time=9:7", "?life-time=noon", "?life-time=10:00:00"])(
    "ignores a time it cannot read (%s)",
    (search) => {
      expect(lifeClock(search, real)()).toBe(real());
    },
  );
});
