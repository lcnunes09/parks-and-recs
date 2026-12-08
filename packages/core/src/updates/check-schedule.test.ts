import { describe, expect, it } from "vitest";
import { checkIsDue, CHECK_EVERY_MS, nextCheckDelay } from "./check-schedule.ts";

describe("nextCheckDelay", () => {
  it("is every six hours, spread by up to ten percent", () => {
    expect(nextCheckDelay(() => 0)).toBe(6 * 60 * 60_000);
    expect(nextCheckDelay(() => 0.5)).toBe(6.3 * 60 * 60_000);
    expect(nextCheckDelay(() => 0.999)).toBeLessThan(6.6 * 60 * 60_000);
  });
});

describe("checkIsDue", () => {
  it("is due at start, when nothing was checked yet", () => {
    expect(checkIsDue(undefined, 1_000, CHECK_EVERY_MS)).toBe(true);
  });

  it("is not due before the delay has passed", () => {
    expect(checkIsDue(0, CHECK_EVERY_MS - 1, CHECK_EVERY_MS)).toBe(false);
  });

  it("is due as soon as the computer wakes after sleeping past the time", () => {
    expect(checkIsDue(0, CHECK_EVERY_MS + 3 * 60 * 60_000, CHECK_EVERY_MS)).toBe(true);
  });
});
