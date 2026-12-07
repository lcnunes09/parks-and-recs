import { LIMITS, localDay, type Contest, type NoStarReason } from "@parks-and-recs/core";
import type { DayTotal, SpendLedger } from "./spend-ledger.ts";

/**
 * What the Tokens tab and the cards see: numbers only. Built on the server from the spend record, so the page
 * never holds the key or anything the model was sent.
 */
/** Last week's Agent of the Week contest, as numbers only: the facts the choice used. */
export interface ContestView {
  readonly winner?: string;
  /** Why nobody won, when nobody did. */
  readonly reason?: NoStarReason;
  /** False when no work tokens were known, so the table has no tokens column. */
  readonly tokensKnown: boolean;
  readonly rows: readonly {
    readonly agentId: string;
    readonly minutes: number;
    readonly workingTurns: number;
    readonly days: number;
    readonly tokens?: number;
    /** The average of the teammate's shares, as a whole percent. */
    readonly percent: number;
  }[];
}

export function contestView(contest: Contest): ContestView {
  return {
    ...(contest.winner !== undefined ? { winner: contest.winner } : {}),
    ...(contest.reason !== undefined ? { reason: contest.reason } : {}),
    tokensKnown: contest.tokensKnown,
    rows: contest.rows.map((row) => ({
      agentId: row.agentId,
      minutes: Math.round(row.workMs / 60_000),
      workingTurns: row.workingTurns,
      days: row.daysWorked,
      ...(row.tokens !== undefined ? { tokens: row.tokens } : {}),
      percent: Math.round(row.score * 100),
    })),
  };
}

export interface BudgetReport {
  readonly on: boolean;
  readonly today?: {
    readonly fun: number;
    readonly funTotal: number;
    readonly growth: number;
    readonly growthTotal: number;
    readonly bonus: number;
    readonly bonusTotal: number;
    /** Fun tokens (wallets and bonus) used this calendar month. */
    readonly month: number;
  };
  /** The last seven days with spending, oldest first. */
  readonly days?: readonly DayTotal[];
  /** Each agent that spent today: its wallet and bonus use. */
  readonly agents?: readonly { readonly agentId: string; readonly fun: number; readonly bonus: number }[];
  /** This week's Agent of the Week. */
  readonly star?: string;
  /** How last week's star was chosen (or why nobody was). */
  readonly contest?: ContestView;
  /** Each agent's latest thought ("Today's thought" on its card). */
  readonly thoughts?: readonly { readonly agentId: string; readonly text: string }[];
}

/** The fun budget is off (no key): the Tokens tab says so and how to turn it on. */
export const OFF: BudgetReport = { on: false };

export interface BudgetReportDeps {
  readonly ledger: SpendLedger;
  readonly roster: readonly string[];
  readonly now: () => number;
  readonly star: () => { readonly agent: string; readonly since: string } | undefined;
  /** Last week's contest, once there is a fun clock to ask. */
  readonly contest?: () => ContestView;
}

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

export function budgetReport({ ledger, roster, now, star, contest }: BudgetReportDeps): BudgetReport {
  const date = new Date(now());
  const today = localDay(date);
  const weekAgo = localDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6));
  const monthStart = localDay(new Date(date.getFullYear(), date.getMonth(), 1));
  const starNow = star();
  const spent = ledger.spentOn(today, starNow?.since ?? today);
  const todayTotal = ledger.days(today, today).at(0);
  const month = ledger.days(monthStart, today);
  return {
    on: true,
    today: {
      fun: todayTotal?.fun ?? 0,
      funTotal: LIMITS.funPerAgent * roster.length,
      growth: spent.growth,
      growthTotal: LIMITS.growthPool,
      bonus: todayTotal?.bonus ?? 0,
      bonusTotal: LIMITS.bonus,
      month: sum(month.map((d) => d.fun + d.bonus)),
    },
    days: ledger.days(weekAgo, today),
    agents: roster
      .filter((agentId) => spent.fun.has(agentId) || spent.bonus.has(agentId))
      .map((agentId) => ({
        agentId,
        fun: spent.fun.get(agentId) ?? 0,
        bonus: spent.bonus.get(agentId) ?? 0,
      })),
    ...(starNow !== undefined ? { star: starNow.agent } : {}),
    ...(contest !== undefined ? { contest: contest() } : {}),
    thoughts: [...ledger.thoughts()].map(([agentId, thought]) => ({ agentId, text: thought.text })),
  };
}
