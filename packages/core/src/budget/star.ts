/** The weeks the Agent of the Week is chosen from: Monday 00:00 to Sunday 24:00 on this computer's clock. */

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
