import { k } from "./budget.ts";
import type { WorkView } from "./work.ts";

/**
 * "Threads using the most" (spec thread-usage): the office's work tokens per thread (Claude Code session), biggest
 * first, with each thread's share of the whole period. Pure sums over what the office already sent; no clock, no
 * guessing.
 */

export type ThreadPeriod = "today" | "week";

export interface ThreadRow {
  readonly sessionId: string;
  readonly title: string;
  readonly agentId: string;
  readonly tokens: number;
  /** "1.1B", "91M": the same short form as everywhere else. */
  readonly words: string;
  /** Whole percent of the period's total (shares may not add to exactly 100). */
  readonly percent: number;
}

export interface ThreadList {
  readonly rows: readonly ThreadRow[];
  /** All work tokens of the period, the base for each share. */
  readonly total: number;
}

export const UNTITLED = "Untitled session";

export function threadList(work: WorkView, period: ThreadPeriod): ThreadList {
  const used = work.threads
    .map((thread) => ({ thread, tokens: period === "today" ? thread.today : thread.week }))
    .filter(({ tokens }) => tokens > 0)
    .sort((a, b) => b.tokens - a.tokens);
  const total = used.reduce((sum, { tokens }) => sum + tokens, 0);
  const rows = used.map(({ thread, tokens }) => ({
    sessionId: thread.sessionId,
    title: thread.title ?? UNTITLED,
    agentId: thread.agentId,
    tokens,
    words: k(tokens),
    percent: Math.round((tokens / total) * 100),
  }));
  return { rows, total };
}
