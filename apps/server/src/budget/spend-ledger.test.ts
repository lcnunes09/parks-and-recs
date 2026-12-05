import { describe, expect, it } from "vitest";
import { MemorySpendLedger, type SpendLedger, type SpendRow } from "./spend-ledger.ts";
import { SqliteSpendLedger } from "./sqlite-spend-ledger.ts";

const row = (day: string, purse: SpendRow["purse"], agent: string | null, tokens: number): SpendRow => ({
  at: `${day}T12:00:00.000Z`,
  day,
  purse,
  agent,
  activity: purse === "fun" ? "banter" : purse === "growth" ? "reflection" : "banter",
  tokens,
});

// One contract, two ledgers: the memory one used in tests must behave exactly like the real one.
describe.each([
  ["memory", () => new MemorySpendLedger()],
  ["sqlite", () => SqliteSpendLedger.open(":memory:")],
] as [string, () => SpendLedger][])("%s spend ledger", (_name, make) => {
  it("Counting what was used: adds up each agent's wallet and the growth pool for one day", () => {
    const ledger = make();
    ledger.record([row("2026-12-05", "fun", "builder", 75), row("2026-12-05", "fun", "reviewer", 75)]);
    ledger.record([row("2026-12-05", "fun", "builder", 10), row("2026-12-05", "growth", "builder", 140)]);
    ledger.record([row("2026-12-04", "fun", "builder", 9_999)]);

    const spent = ledger.spentOn("2026-12-05", "2026-11-30");
    expect(spent.fun).toEqual(
      new Map([
        ["builder", 85],
        ["reviewer", 75],
      ]),
    );
    expect(spent.growth).toBe(140);
  });

  it("A new day: yesterday's spending is not today's", () => {
    const ledger = make();
    ledger.record([row("2026-12-04", "fun", "reviewer", 10_000)]);

    expect(ledger.spentOn("2026-12-05", "2026-11-30").fun.size).toBe(0);
  });

  it("counts the star's bonus for the whole week of the win", () => {
    const ledger = make();
    ledger.record([row("2026-11-29", "bonus", "builder", 500), row("2026-12-01", "bonus", "builder", 300)]);
    ledger.record([row("2026-12-03", "bonus", "builder", 200)]);

    expect(ledger.spentOn("2026-12-03", "2026-11-30").bonus).toEqual(new Map([["builder", 500]]));
  });

  it("gives per-day totals for the Tokens tab, oldest first", () => {
    const ledger = make();
    ledger.record([
      row("2026-12-03", "fun", "builder", 100),
      row("2026-12-05", "fun", "builder", 50),
      row("2026-12-05", "growth", null, 20),
      row("2026-12-05", "bonus", "builder", 5),
      row("2026-12-06", "fun", "builder", 1),
    ]);

    expect(ledger.days("2026-12-03", "2026-12-05")).toEqual([
      { day: "2026-12-03", fun: 100, growth: 0, bonus: 0 },
      { day: "2026-12-05", fun: 50, growth: 20, bonus: 5 },
    ]);
  });

  it("keeps each agent's latest thought, so a restart neither forgets it nor writes another that day", () => {
    const ledger = make();
    ledger.saveThought("builder", "2026-12-04", "A calm day.");
    ledger.saveThought("builder", "2026-12-05", "Two projects, one good day.");
    ledger.saveThought("reviewer", "2026-12-05", "Lots to read.");

    expect(ledger.thoughts()).toEqual(
      new Map([
        ["builder", { day: "2026-12-05", text: "Two projects, one good day." }],
        ["reviewer", { day: "2026-12-05", text: "Lots to read." }],
      ]),
    );
  });

  it("remembers the Agent of the Week once picked, so a restart does not pick again", () => {
    const ledger = make();
    expect(ledger.starOf("2026-11-30")).toBeUndefined();

    ledger.setStar("2026-11-30", "builder");
    ledger.setStar("2026-11-30", "reviewer");
    ledger.setStar("2026-12-07", null);

    expect(ledger.starOf("2026-11-30")).toBe("builder");
    expect(ledger.starOf("2026-12-07")).toBeNull();
  });
});

describe("SqliteSpendLedger", () => {
  it("refuses rows the table does not allow, such as negative tokens", () => {
    const ledger = SqliteSpendLedger.open(":memory:");
    expect(() => {
      ledger.record([row("2026-12-05", "fun", "builder", -1)]);
    }).toThrow();
    // All or nothing: a refused batch records none of its rows.
    expect(() => {
      ledger.record([row("2026-12-05", "fun", "builder", 5), row("2026-12-05", "fun", "x", -1)]);
    }).toThrow();
    expect(ledger.spentOn("2026-12-05", "2026-11-30").fun.size).toBe(0);
    ledger.close();
  });
});
