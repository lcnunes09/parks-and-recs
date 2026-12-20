import { summaryLine } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

export interface SummaryLineProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  /** Which release you are looking at, such as "v0.7.0". Left out until the office says. */
  readonly version?: string | undefined;
  /** Everything waiting on you, from the same count as the panel and the tab. Left out, it counts agents only. */
  readonly waitingOnYou?: number;
  /** Rows the panel shows as working, from the same rule as its project headers. Left out, it counts agents only. */
  readonly working?: number;
  /** Only for tests; left out, the computer's own time zone is used. */
  readonly timeZone?: string;
}

/**
 * "Parks & Recs | v0.7.0", "2 working · 1 needs you · 5 free" and the local time, at the top of the window. The release sits beside the name in small grey
 * print, so you always know which version you are looking at. The bar is decoration, so screen readers skip it.
 */
export function SummaryLine({ rows, now, version, waitingOnYou, working, timeZone }: SummaryLineProps) {
  const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(now);
  return (
    <header className="summary">
      <strong>
        Parks &amp; Recs
        {version !== undefined && (
          <>
            <span className="sep" aria-hidden="true">
              {" | "}
            </span>
            <span className="version">{version}</span>
          </>
        )}
      </strong>
      <span role="status">{summaryLine(rows, waitingOnYou, working)}</span>
      <time dateTime={new Date(now).toISOString()}>{time}</time>
    </header>
  );
}
