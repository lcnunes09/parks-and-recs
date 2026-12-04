import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUIET_CHECK_INTERVAL_MS, startTicker } from "./ticker.ts";

describe("startTicker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("checks for quiet agents every 15 seconds until stopped", () => {
    const tick = vi.fn();
    const stop = startTicker(tick);

    vi.advanceTimersByTime(QUIET_CHECK_INTERVAL_MS * 2);
    expect(tick).toHaveBeenCalledTimes(2);

    stop();
    vi.advanceTimersByTime(QUIET_CHECK_INTERVAL_MS * 2);
    expect(tick).toHaveBeenCalledTimes(2);
  });
});
