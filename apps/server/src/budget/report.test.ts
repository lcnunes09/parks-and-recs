import { describe, expect, it } from "vitest";
import { budgetReport, OFF } from "./report.ts";
import { MemorySpendLedger, type SpendRow } from "./spend-ledger.ts";

const row = (day: string, purse: SpendRow["purse"], agent: string | null, tokens: number): SpendRow => ({
  at: "",
  day,
  purse,
  agent,
  activity: "banter",
  tokens,
});
const NOW = new Date(2026, 11, 5, 15, 0).getTime();

describe("budgetReport", () => {
  it("Reading today: the team's wallets against 10k each, the growth pool against 5k and the bonus against 2k", () => {
    const ledger = new MemorySpendLedger();
    ledger.record([
      row("2026-12-05", "fun", "builder", 7_400),
      row("2026-12-05", "fun", "reviewer", 5_000),
      row("2026-12-05", "growth", "builder", 3_100),
      row("2026-12-05", "bonus", "builder", 200),
      row("2026-12-01", "fun", "builder", 1_000),
      row("2026-11-28", "fun", "builder", 500),
      row("2026-11-20", "fun", "builder", 900),
    ]);
    ledger.saveThought("builder", "2026-12-04", "A calm day.");

    const report = budgetReport({
      ledger,
      roster: ["builder", "reviewer", "a", "b", "c", "d", "e", "f"],
      now: () => NOW,
      star: () => ({ agent: "builder", since: "2026-11-30" }),
    });

    expect(report).toEqual({
      on: true,
      today: {
        fun: 12_400,
        funTotal: 80_000,
        growth: 3_100,
        growthTotal: 5_000,
        bonus: 200,
        bonusTotal: 2_000,
        month: 13_600,
      },
      days: [
        { day: "2026-12-01", fun: 1_000, growth: 0, bonus: 0 },
        { day: "2026-12-05", fun: 12_400, growth: 3_100, bonus: 200 },
      ],
      agents: [
        { agentId: "builder", fun: 7_400, bonus: 200 },
        { agentId: "reviewer", fun: 5_000, bonus: 0 },
      ],
      star: "builder",
      thoughts: [{ agentId: "builder", text: "A calm day." }],
    });
  });

  it("No key: says only that the budget is off", () => {
    expect(OFF).toEqual({ on: false });
  });
});
