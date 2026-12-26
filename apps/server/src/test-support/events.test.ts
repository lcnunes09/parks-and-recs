import { describe, expect, it } from "vitest";
import { earlyMorningClock } from "./events.ts";

describe("earlyMorningClock", () => {
  // Starting the office replays today's life one second at a time from local midnight. A clock late in the day made
  // each start in the office tests replay up to 17 hours, which was slow enough to time out on a busy CI machine.
  it("reads a time in the first ten minutes of the computer's local day, so a start replays almost nothing", () => {
    const now = earlyMorningClock().now();
    const midnight = new Date(now).setHours(0, 0, 0, 0);
    expect(now.getTime() - midnight).toBeGreaterThanOrEqual(0);
    expect(now.getTime() - midnight).toBeLessThan(10 * 60_000);
  });

  it("moves forward by hand like the other test clock", () => {
    const clock = earlyMorningClock();
    const before = clock.now().getTime();
    clock.advance(1_000);
    expect(clock.now().getTime() - before).toBe(1_000);
  });
});
