import { summaryLine } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

export interface SummaryLineProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  /** Only for tests; left out, the computer's own time zone is used. */
  readonly timeZone?: string;
}

/** "2 working · 1 needs you · 5 free" and the local time, at the top of the window. */
export function SummaryLine({ rows, now, timeZone }: SummaryLineProps) {
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(now);
  return (
    <header className="summary">
      <strong>Parks &amp; Recs</strong>
      <span role="status">{summaryLine(rows)}</span>
      <time dateTime={new Date(now).toISOString()}>{time}</time>
    </header>
  );
}
