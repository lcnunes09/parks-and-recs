/**
 * Agent of the Week: the roster agent that finished the most turns from Monday 00:00 to Sunday 24:00 on this
 * computer's clock. Pure, so the server only has to hand it the finished turns.
 */

export interface FinishedTurn {
  readonly agentId: string;
  /** When the turn finished, in milliseconds. */
  readonly at: number;
}

export interface Week {
  /** Monday 00:00 local time, in milliseconds (inclusive). */
  readonly start: number;
  /** The next Monday 00:00 local time (exclusive). */
  readonly end: number;
}

/** Last week: from the Monday before this week's Monday, to this week's Monday, both at 00:00 local time. */
export function lastWeek(now: Date): Week {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // getDay(): Sunday 0 … Saturday 6, so Monday is (day + 6) % 7 days back.
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const before = new Date(monday);
  before.setDate(before.getDate() - 7);
  return { start: before.getTime(), end: monday.getTime() };
}

/** The star, or undefined when no roster agent finished a turn. A tie goes to the earliest last turn. */
export function starOfWeek(
  finished: readonly FinishedTurn[],
  week: Week,
  roster: readonly string[],
): string | undefined {
  const onRoster = new Set(roster);
  const tally = new Map<string, { turns: number; last: number }>();
  for (const turn of finished) {
    if (!onRoster.has(turn.agentId) || turn.at < week.start || turn.at >= week.end) continue;
    const seen = tally.get(turn.agentId) ?? { turns: 0, last: 0 };
    tally.set(turn.agentId, { turns: seen.turns + 1, last: Math.max(seen.last, turn.at) });
  }
  const ranked = [...tally].sort(([, a], [, b]) => b.turns - a.turns || a.last - b.last);
  return ranked.at(0)?.[0];
}
