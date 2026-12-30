import { MAX_WAITING, type HireRecord } from "@parks-and-recs/core";
import { sourceChipLabel } from "../office-model/index.ts";

export interface HireRowsProps {
  readonly waiting: readonly HireRecord[];
  readonly onReview: (agentId: string) => void;
}

/**
 * Waiting agent introductions in Needs you: each is an orange row in the "New teammates" group with a single
 * "Review and hire" button that opens the Hire card. Hidden when there are zero waiting requests.
 */
export function HireRows({ waiting, onReview }: HireRowsProps) {
  if (waiting.length === 0) return null;
  return (
    <section aria-label="New teammates" className="hire-rows-group">
      <h3 className="hire-rows-heading">
        <span>{waiting.length > 1 ? `New teammates · ${String(waiting.length)}` : "New teammates"}</span>
        {waiting.length >= MAX_WAITING && (
          <span className="quiet">{`${String(waiting.length)} of ${String(MAX_WAITING)} waiting`}</span>
        )}
      </h3>
      <ul className="hire-rows" aria-label="New teammates">
        {waiting.map((record) => {
          const { introduction } = record;
          const name = introduction.name ?? record.name;
          const summary = introduction.title ?? introduction.role ?? "Proposed teammate";
          return (
            <li key={record.agentId} className="hire-row" data-waiting>
              <div className="hire-row-head">
                <span className="hire-row-name">{name}</span>
                <span
                  className={introduction.runsOn === "cloud" ? "chip chip-cloud" : "chip hire-source-chip"}
                >
                  {sourceChipLabel(introduction.runsOn)}
                </span>
              </div>
              <p className="hire-row-summary">{summary}</p>
              <p className="hire-row-state">Needs you</p>
              <button
                type="button"
                className="hire-review"
                onClick={() => {
                  onReview(record.agentId);
                }}
              >
                Review and hire
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
