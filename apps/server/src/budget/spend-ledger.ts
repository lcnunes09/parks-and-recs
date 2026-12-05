import type { Spent } from "@parks-and-recs/core";

/** One row of spending: which purse paid, for whom, for what, and how many tokens. */
export interface SpendRow {
  /** ISO time of the call. */
  readonly at: string;
  /** The local day ("2026-12-05"), when wallets reset. */
  readonly day: string;
  readonly purse: "fun" | "growth" | "bonus";
  /** Null for the growth pool when the cost is shared. */
  readonly agent: string | null;
  readonly activity: "banter" | "reflection" | "speech";
  readonly tokens: number;
}

/** One day's totals for the Tokens tab. */
export interface DayTotal {
  readonly day: string;
  readonly fun: number;
  readonly growth: number;
  readonly bonus: number;
}

/**
 * The spend record. The budget code needs only this interface, not SQLite (Dependency Inversion), so tests use
 * the memory ledger and the office uses `SqliteSpendLedger`. Both pass the same contract tests.
 */
export interface SpendLedger {
  /** Today's wallets and growth pool, and the bonus used since the star's week began. */
  spentOn(day: string, bonusFrom: string): Spent;
  /** Records a call's rows, all or none. */
  record(rows: readonly SpendRow[]): void;
  /** Per-day totals from one day to another (both included), oldest first; days with no spending are left out. */
  days(from: string, to: string): DayTotal[];
  /** The star picked for a week (keyed by its Monday): an agent, null for nobody, or undefined when not picked. */
  starOf(week: string): string | null | undefined;
  /** Keeps the first pick for a week; later picks for the same week are ignored. */
  setStar(week: string, agent: string | null): void;
  /** Keeps an agent's thought for a day ("Today's thought" on its card). */
  saveThought(agent: string, day: string, text: string): void;
  /** Each agent's latest thought. */
  thoughts(): Map<string, Thought>;
}

export interface Thought {
  readonly day: string;
  readonly text: string;
}

const add = (map: Map<string, number>, key: string, tokens: number) =>
  map.set(key, (map.get(key) ?? 0) + tokens);

/** Sums rows into what has been spent; shared by both ledgers so they cannot disagree. */
export function spentFrom(rows: Iterable<SpendRow>, day: string, bonusFrom: string): Spent {
  const fun = new Map<string, number>();
  const bonus = new Map<string, number>();
  let growth = 0;
  for (const row of rows) {
    if (row.purse === "bonus") {
      if (row.agent !== null && row.day >= bonusFrom && row.day <= day) add(bonus, row.agent, row.tokens);
    } else if (row.day === day) {
      if (row.purse === "growth") growth += row.tokens;
      else if (row.agent !== null) add(fun, row.agent, row.tokens);
    }
  }
  return { fun, growth, bonus };
}

export class MemorySpendLedger implements SpendLedger {
  readonly #rows: SpendRow[] = [];
  readonly #stars = new Map<string, string | null>();
  readonly #thoughts = new Map<string, Thought>();

  spentOn(day: string, bonusFrom: string): Spent {
    return spentFrom(this.#rows, day, bonusFrom);
  }

  record(rows: readonly SpendRow[]): void {
    this.#rows.push(...rows);
  }

  days(from: string, to: string): DayTotal[] {
    const totals = new Map<string, { fun: number; growth: number; bonus: number }>();
    for (const row of this.#rows) {
      if (row.day < from || row.day > to) continue;
      const total = totals.get(row.day) ?? { fun: 0, growth: 0, bonus: 0 };
      totals.set(row.day, {
        fun: total.fun + (row.purse === "fun" ? row.tokens : 0),
        growth: total.growth + (row.purse === "growth" ? row.tokens : 0),
        bonus: total.bonus + (row.purse === "bonus" ? row.tokens : 0),
      });
    }
    return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([day, total]) => ({ day, ...total }));
  }

  starOf(week: string): string | null | undefined {
    return this.#stars.get(week);
  }

  setStar(week: string, agent: string | null): void {
    if (!this.#stars.has(week)) this.#stars.set(week, agent);
  }

  saveThought(agent: string, day: string, text: string): void {
    const latest = this.#thoughts.get(agent);
    if (latest === undefined || latest.day <= day) this.#thoughts.set(agent, { day, text });
  }

  thoughts(): Map<string, Thought> {
    return new Map(this.#thoughts);
  }
}
