import {
  askedShort,
  nameOf,
  NO_MODEL_RULES,
  projectColour,
  projectOf,
  type ReleaseEntry,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar, ProjectChip } from "./Avatar.tsx";
import { ModelChip } from "./ModelRule.tsx";

export interface ReleaseRowsProps {
  readonly entries: readonly ReleaseEntry[];
  /** Opens the Release card for this release. */
  readonly onReview: (id: string) => void;
  /** Rosa's row, for the small line under the button (her portrait, role and model). */
  readonly rosa?: AgentRow | undefined;
  /** The time now. Left out, the clock. */
  readonly now?: number;
}

/**
 * Rosa's releases in Needs you: each is its own orange row in its project (not a step of a feature), with one
 * button that opens the card. The card holds everything you must see before you press Release.
 */
export function ReleaseRows({ entries, onReview, rosa, now }: ReleaseRowsProps) {
  if (entries.length === 0) return null;
  return (
    <ul className="release-rows" aria-label="Releases">
      {entries.map((entry) => {
        const stopped = entry.state !== "ready";
        return (
          <li
            key={entry.id}
            className={stopped ? "release-row stopped" : "release-row"}
            {...(stopped ? {} : { "data-waiting": true })}
          >
            <div className="release-row-head">
              <ProjectChip name={projectOf(entry.repo)} colour={projectColour(projectOf(entry.repo))} />
              <span className="release-row-title">{`Release ${entry.version}`}</span>
            </div>
            <p className="release-row-state">{stopped ? "Stopped" : "Needs you"}</p>
            {entry.askedBy !== undefined && (
              <p className="release-row-asked">
                {entry.askedBy.recognised
                  ? `Asked by ${rosa === undefined ? "Rosa" : nameOf(rosa)} · ${askedShort(entry.askedBy.at, now ?? Date.now())}`
                  : "Asked by a thread that was not recognised"}
              </p>
            )}
            <button
              type="button"
              className="release-review"
              onClick={() => {
                onReview(entry.id);
              }}
            >
              {stopped ? "Review" : "Review release"}
            </button>
            {rosa !== undefined && (
              <p className="release-row-who">
                <Avatar row={rosa} />
                <span className="name">{nameOf(rosa)}</span>
                <span className="chip">{rosa.member.title}</span>
                <ModelChip row={rosa} rules={NO_MODEL_RULES} />
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
