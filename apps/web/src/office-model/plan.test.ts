import { describe, expect, it } from "vitest";
import { isPlanView, NO_PLAN, planLineWords, planMeterCard } from "./plan.ts";

// Times are built in this computer's own time zone, as the page shows them.
const at = (hour: number, minute = 0, day = 7) => new Date(2026, 11, day, hour, minute).getTime();
const seconds = (ms: number) => Math.floor(ms / 1000);
const NOW = at(15, 13);

const reading = {
  fiveHour: { usedPercent: 42.4, resetsAt: seconds(at(18)) },
  sevenDay: { usedPercent: 18, resetsAt: seconds(at(9, 0, 10)) },
  at: new Date(at(15, 10)).toISOString(),
};

describe("planMeterCard (spec: Plan meter with real numbers only)", () => {
  it("A fresh reading: the percentage, when it resets and how old the reading is", () => {
    expect(planMeterCard({ line: true, reading }, "fiveHour", NOW)).toEqual({
      label: "Plan: 5-hour limit",
      value: "42%",
      percent: 42.4,
      note: "From your terminal, as of 3:10 PM · resets 6:00 PM",
    });
  });

  it("names the day when the reset is more than a day away", () => {
    expect(planMeterCard({ line: true, reading }, "sevenDay", NOW).note).toBe(
      "From your terminal, as of 3:10 PM · resets Thu 9:00 AM",
    );
  });

  it("No reading yet: unknown, and where it fills in from", () => {
    expect(planMeterCard(NO_PLAN, "sevenDay", NOW)).toEqual({
      label: "Plan: weekly limit",
      value: "unknown",
      note: "Fills in from a terminal session with the office's status line.",
    });
  });

  it("A cloud-only day: no percentage, and it says to open a terminal session", () => {
    expect(planMeterCard(NO_PLAN, "fiveHour", NOW, true)).toEqual({
      label: "Plan: 5-hour limit",
      value: "unknown",
      note: "Open a terminal session to read your plan limits",
    });
  });

  it("a cloud-only day does not hide a real reading", () => {
    expect(planMeterCard({ line: true, reading }, "fiveHour", NOW, true).value).toBe("42%");
  });

  it("Only one limit reported: the other is unknown", () => {
    const { sevenDay: _gone, ...fiveOnly } = reading;
    expect(planMeterCard({ line: true, reading: fiveOnly }, "sevenDay", NOW).value).toBe("unknown");
  });

  it("The limit has reset: unknown again", () => {
    expect(planMeterCard({ line: true, reading }, "fiveHour", at(18, 1)).value).toBe("unknown");
  });
});

describe("the weekly Fable row (spec thread-usage)", () => {
  it("Fable limit not reported: says so, with no percentage and no bar", () => {
    expect(planMeterCard({ line: true, reading }, "sevenDayFable", NOW)).toEqual({
      label: "Plan: Weekly · Fable",
      value: "Not reported by Claude Code yet",
      quiet: true,
      note: "Claude Code does not hand this limit to the office yet.",
    });
    expect(planMeterCard(NO_PLAN, "sevenDayFable", NOW, true).value).toBe("Not reported by Claude Code yet");
  });

  it("Fable limit reported later: shows it like the other meters", () => {
    const withFable = { ...reading, sevenDayFable: { usedPercent: 6, resetsAt: seconds(at(9, 0, 10)) } };
    expect(planMeterCard({ line: true, reading: withFable }, "sevenDayFable", NOW)).toEqual({
      label: "Plan: Weekly · Fable",
      value: "6%",
      percent: 6,
      note: "From your terminal, as of 3:10 PM · resets Thu 9:00 AM",
    });
  });

  it("refuses a malformed Fable reading", () => {
    expect(
      isPlanView({ line: true, reading: { ...reading, sevenDayFable: { usedPercent: 500, resetsAt: 1 } } }),
    ).toBe(false);
  });
});

describe("planLineWords (Control tower)", () => {
  it("says whether the office's status line is on", () => {
    expect(planLineWords({ line: true })).toBe("Plan meter: on (status line)");
    expect(planLineWords(NO_PLAN)).toBe("Plan meter: off");
  });
});

describe("isPlanView", () => {
  it("accepts the office's plan view", () => {
    expect(isPlanView({ line: true, reading })).toBe(true);
    expect(isPlanView({ line: false })).toBe(true);
  });

  it.each([
    ["no line flag", { reading }],
    [
      "a percentage that is text",
      { line: true, reading: { ...reading, fiveHour: { usedPercent: "42", resetsAt: 1 } } },
    ],
    ["a reading without a time", { line: true, reading: { fiveHour: reading.fiveHour } }],
    ["not an object", "on"],
  ])("refuses %s", (_name, value) => {
    expect(isPlanView(value)).toBe(false);
  });
});
