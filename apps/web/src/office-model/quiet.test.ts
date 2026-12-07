import { describe, expect, it } from "vitest";
import { QUIET_NEWS_MS, quietNews } from "./quiet.ts";

const NOW = Date.UTC(2026, 11, 7, 7, 0);
const MIN = 60_000;

describe("quietNews", () => {
  it("Sam goes quiet: working with no news for 12 minutes says so", () => {
    const quiet = quietNews({ state: "calling_tool", lastHeardAt: NOW - 12 * MIN }, NOW);
    expect(quiet).toEqual({ words: "no news for 12 min", minutes: 12 });
  });

  it("Busy and talking: news 30 seconds ago is not quiet, however long the state has lasted", () => {
    expect(quietNews({ state: "calling_tool", lastHeardAt: NOW - 30_000 }, NOW)).toBeUndefined();
  });

  it("starts at 3 minutes, not before", () => {
    expect(quietNews({ state: "thinking", lastHeardAt: NOW - QUIET_NEWS_MS + 1 }, NOW)).toBeUndefined();
    expect(quietNews({ state: "thinking", lastHeardAt: NOW - QUIET_NEWS_MS }, NOW)?.minutes).toBe(3);
  });

  it.each(["thinking", "calling_tool", "handoff"] as const)("applies to %s", (state) => {
    expect(quietNews({ state, lastHeardAt: NOW - 10 * MIN }, NOW)).toBeDefined();
  });

  it.each(["blocked", "replied", "done", "idle", "clocked_out"] as const)(
    "Waiting is not quiet: %s is never marked",
    (state) => {
      expect(quietNews({ state, lastHeardAt: NOW - 20 * MIN }, NOW)).toBeUndefined();
    },
  );

  it("says nothing when the office never heard from the agent", () => {
    expect(quietNews({ state: "calling_tool" }, NOW)).toBeUndefined();
  });

  it("counts hours once it is long", () => {
    expect(quietNews({ state: "calling_tool", lastHeardAt: NOW - 125 * MIN }, NOW)?.words).toBe(
      "no news for 2 h",
    );
  });
});
