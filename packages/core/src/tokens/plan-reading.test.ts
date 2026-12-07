import { describe, expect, it } from "vitest";
import {
  limitsFromStatus,
  meterOf,
  planLimitsSchema,
  planLineText,
  planReadingSchema,
} from "./plan-reading.ts";

const NOW = Date.parse("2026-12-07T15:10:00-05:00");
const IN_AN_HOUR = Math.floor(NOW / 1000) + 3600;

/** What Claude Code hands a status line command, with the parts the office must never keep. */
const status = (rateLimits: unknown) => ({
  session_id: "6b1f0c2e",
  cwd: "/home/me/secret-project",
  model: { id: "claude-opus-5-5", display_name: "Opus" },
  cost: { total_cost_usd: 1.23 },
  workspace: { current_dir: "/home/me/secret-project" },
  rate_limits: rateLimits,
});

describe("limitsFromStatus (spec: Nothing else leaves)", () => {
  it("keeps only the two percentages and their reset times", () => {
    const limits = limitsFromStatus(
      status({
        five_hour: { used_percentage: 42.4, resets_at: IN_AN_HOUR },
        seven_day: { used_percentage: 18, resets_at: IN_AN_HOUR + 86_400 },
      }),
      NOW,
    );
    expect(limits).toEqual({
      fiveHour: { usedPercent: 42.4, resetsAt: IN_AN_HOUR },
      sevenDay: { usedPercent: 18, resetsAt: IN_AN_HOUR + 86_400 },
    });
    expect(JSON.stringify(limits)).not.toMatch(/secret|opus|cost|6b1f/i);
  });

  it("leaves out a window that is missing (Only one limit reported)", () => {
    expect(
      limitsFromStatus(status({ five_hour: { used_percentage: 5, resets_at: IN_AN_HOUR } }), NOW),
    ).toEqual({
      fiveHour: { usedPercent: 5, resetsAt: IN_AN_HOUR },
    });
  });

  it.each([
    ["no rate limits (not a Pro or Max plan, or before the first answer)", undefined],
    ["a percentage over 100", { five_hour: { used_percentage: 140, resets_at: IN_AN_HOUR } }],
    ["a negative percentage", { five_hour: { used_percentage: -1, resets_at: IN_AN_HOUR } }],
    ["a percentage that is text", { five_hour: { used_percentage: "42", resets_at: IN_AN_HOUR } }],
    ["a reset time in the past", { five_hour: { used_percentage: 42, resets_at: IN_AN_HOUR - 7200 } }],
    ["a reset time that is not a whole number", { five_hour: { used_percentage: 42, resets_at: 1.5 } }],
  ])("keeps nothing for %s", (_name, rateLimits) => {
    expect(limitsFromStatus(status(rateLimits), NOW)).toEqual({});
  });

  it("keeps nothing from input that is not an object", () => {
    expect(limitsFromStatus("hello", NOW)).toEqual({});
    expect(limitsFromStatus(null, NOW)).toEqual({});
  });
});

describe("planLineText", () => {
  it("shows both percentages, rounded", () => {
    expect(
      planLineText({
        fiveHour: { usedPercent: 42.4, resetsAt: IN_AN_HOUR },
        sevenDay: { usedPercent: 17.6, resetsAt: IN_AN_HOUR },
      }),
    ).toBe("Office · Plan 42% · week 18%");
  });

  it("shows only what it has", () => {
    expect(planLineText({ sevenDay: { usedPercent: 3, resetsAt: IN_AN_HOUR } })).toBe("Office · week 3%");
    expect(planLineText({})).toBe("Office");
  });
});

describe("planLimitsSchema (what POST /plan accepts)", () => {
  it("accepts a reading and strips anything extra", () => {
    const parsed = planLimitsSchema.parse({
      fiveHour: { usedPercent: 42, resetsAt: IN_AN_HOUR, cwd: "/home/me" },
      model: "claude-opus-5-5",
    });
    expect(parsed).toEqual({ fiveHour: { usedPercent: 42, resetsAt: IN_AN_HOUR } });
  });

  it.each([
    ["a percentage over 100", { fiveHour: { usedPercent: 101, resetsAt: IN_AN_HOUR } }],
    ["a reset time that is text", { sevenDay: { usedPercent: 1, resetsAt: "soon" } }],
    ["not an object", "42%"],
  ])("refuses %s", (_name, body) => {
    expect(planLimitsSchema.safeParse(body).success).toBe(false);
  });
});

describe("meterOf (spec: Plan meter with real numbers only)", () => {
  const reading = { fiveHour: { usedPercent: 42, resetsAt: IN_AN_HOUR }, at: new Date(NOW).toISOString() };

  it("A fresh reading: the percentage, when it resets and when it was read", () => {
    expect(meterOf(reading, "fiveHour", NOW)).toEqual({
      usedPercent: 42,
      resetsAt: IN_AN_HOUR * 1000,
      at: NOW,
    });
  });

  it("No reading yet: unknown", () => {
    expect(meterOf(undefined, "fiveHour", NOW)).toBeUndefined();
  });

  it("Only one limit reported: the other is unknown", () => {
    expect(meterOf(reading, "sevenDay", NOW)).toBeUndefined();
  });

  it("The limit has reset: unknown again, never guessed", () => {
    expect(meterOf(reading, "fiveHour", IN_AN_HOUR * 1000 + 1)).toBeUndefined();
  });
});

describe("planReadingSchema", () => {
  it("needs the time the reading arrived", () => {
    expect(planReadingSchema.safeParse({ fiveHour: { usedPercent: 1, resetsAt: IN_AN_HOUR } }).success).toBe(
      false,
    );
    expect(planReadingSchema.safeParse({ at: "2026-12-07T15:10:00.000Z" }).success).toBe(true);
  });
});

describe("the weekly Fable limit (spec thread-usage: A weekly Fable row that never guesses)", () => {
  const fable = { used_percentage: 6, resets_at: IN_AN_HOUR + 86_400 };

  it("keeps it when Claude Code reports it, and nothing else about the status", () => {
    const limits = limitsFromStatus(status({ seven_day_fable: fable }), NOW);
    expect(limits).toEqual({ sevenDayFable: { usedPercent: 6, resetsAt: IN_AN_HOUR + 86_400 } });
  });

  it("has no Fable limit when Claude Code does not report one", () => {
    const limits = limitsFromStatus(
      status({ five_hour: { used_percentage: 1, resets_at: IN_AN_HOUR } }),
      NOW,
    );
    expect(limits).not.toHaveProperty("sevenDayFable");
  });

  it("accepts it in a reading and shows it as a meter", () => {
    const reading = planReadingSchema.parse({
      sevenDayFable: { usedPercent: 6, resetsAt: IN_AN_HOUR + 86_400 },
      at: new Date(NOW).toISOString(),
    });
    expect(meterOf(reading, "sevenDayFable", NOW)).toMatchObject({ usedPercent: 6 });
    expect(meterOf(reading, "sevenDay", NOW)).toBeUndefined();
  });

  it("does not change the status line's one short line", () => {
    expect(planLineText({ sevenDayFable: { usedPercent: 6, resetsAt: IN_AN_HOUR } })).toBe("Office");
  });
});
