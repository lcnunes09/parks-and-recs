import { describe, expect, it } from "vitest";
import { lastWeek } from "./star.ts";

describe("lastWeek", () => {
  it("is last Monday 00:00 to this Monday 00:00 on this computer's clock", () => {
    // Monday 7 December 2026, 08:00 → 30 November to 7 December.
    const week = lastWeek(new Date(2026, 11, 7, 8, 0));
    expect(week.start).toBe(new Date(2026, 10, 30).getTime());
    expect(week.end).toBe(new Date(2026, 11, 7).getTime());
    // Sunday 6 December 2026 still belongs to the week that started 30 November, so last week is the one before.
    expect(lastWeek(new Date(2026, 11, 6, 23, 59)).start).toBe(new Date(2026, 10, 23).getTime());
  });
});
