import { describe, expect, it } from "vitest";
import { BUDGET_OFF, dayWords, isBudget, isOfficeLine, k, starOf, thoughtOf, walletOf } from "./budget.ts";

const report = {
  on: true,
  today: {
    fun: 12_400,
    funTotal: 80_000,
    growth: 3_100,
    growthTotal: 5_000,
    bonus: 800,
    bonusTotal: 2_000,
    month: 41_000,
  },
  days: [{ day: "2026-12-05", fun: 12_400, growth: 3_100, bonus: 800 }],
  agents: [{ agentId: "builder", fun: 1_200, bonus: 0 }],
  star: "builder",
  thoughts: [{ agentId: "builder", text: "Two projects, one good day." }],
};

describe("k", () => {
  it("Reading today: writes tokens the way the prototype does", () => {
    expect(k(12_400)).toBe("12.4k");
    expect(k(80_000)).toBe("80k");
    expect(k(3_100)).toBe("3.1k");
    expect(k(950)).toBe("950");
    expect(k(0)).toBe("0");
    expect(k(150_000)).toBe("150k");
  });

  it("A busy agent: millions read as M (show-work-tokens)", () => {
    expect(k(1_234_000)).toBe("1.2M");
    expect(k(999_999)).toBe("1M");
    expect(k(1_000_000)).toBe("1M");
    expect(k(15_208_153)).toBe("15.2M");
    expect(k(91_000_000)).toBe("91M");
    expect(k(550_000_000)).toBe("550M");
    expect(k(999_400_000)).toBe("999.4M");
    expect(k(1_100_000_000)).toBe("1.1B");
    expect(k(1_700_000_000)).toBe("1.7B");
  });
});

describe("isBudget", () => {
  it("accepts the office's report and the off switch, and nothing else", () => {
    expect(isBudget(report)).toBe(true);
    expect(isBudget(BUDGET_OFF)).toBe(true);
    expect(isBudget({ on: "yes" })).toBe(false);
    expect(isBudget({ on: true, today: { fun: "lots" } })).toBe(false);
    expect(isBudget({ on: true, days: [{ day: 5 }] })).toBe(false);
    expect(isBudget({ on: true, agents: [{ agentId: "x", fun: 1 }] })).toBe(false);
    expect(isBudget({ on: true, thoughts: [{ agentId: "x" }] })).toBe(false);
    expect(isBudget({ on: true, star: 3 })).toBe(false);
    expect(isBudget(null)).toBe(false);
  });
});

describe("one agent's numbers", () => {
  it("gives the card's wallet line, today's thought and the star", () => {
    expect(walletOf(report, "builder")).toBe("1.2k / 10k");
    expect(walletOf(report, "reviewer")).toBe("0 / 10k");
    expect(walletOf(BUDGET_OFF, "builder")).toBeUndefined();
    expect(thoughtOf(report, "builder")).toBe("Two projects, one good day.");
    expect(thoughtOf(report, "reviewer")).toBeUndefined();
    expect(starOf(report)).toBe("builder");
    expect(starOf(BUDGET_OFF)).toBeUndefined();
  });
});

describe("dayWords", () => {
  it("names a day the short way, on this computer's calendar", () => {
    expect(dayWords("2026-12-05")).toMatch(/Sat/);
    expect(dayWords("2026-12-05")).toMatch(/5/);
  });
});

describe("isOfficeLine", () => {
  it("accepts an evening thought or the star's thank-you", () => {
    expect(isOfficeLine({ from: "builder", text: "A good day.", kind: "growth" })).toBe(true);
    expect(isOfficeLine({ from: "builder", text: "Thanks!", kind: "star" })).toBe(true);
    expect(isOfficeLine({ from: "builder", text: "Hi", kind: "work" })).toBe(false);
    expect(isOfficeLine({ from: "builder", kind: "growth" })).toBe(false);
  });
});
