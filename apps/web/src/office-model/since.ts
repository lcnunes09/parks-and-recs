const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Only for tests: pin the time zone. Left out, the computer's own time zone is used. */
export interface SinceOptions {
  readonly timeZone?: string;
}

const dayKey = (ms: number, timeZone: string | undefined) =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    ms,
  );

/**
 * How long an agent has had its status: "just now", "for 12 min", "since 9:04 AM" (today) or "since Dec 3".
 * `now` is passed in, not read from the clock, so tests are exact and the whole window shares one "now".
 */
export function sinceWords(since: number | undefined, now: number, options: SinceOptions = {}): string {
  if (since === undefined) return "";
  const elapsed = now - since;
  if (elapsed < MINUTE) return "just now";
  if (elapsed < HOUR) return `for ${Math.floor(elapsed / MINUTE)} min`;
  const { timeZone } = options;
  if (dayKey(since, timeZone) === dayKey(now, timeZone)) {
    return `since ${new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(since)}`;
  }
  return `since ${new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric" }).format(since)}`;
}
