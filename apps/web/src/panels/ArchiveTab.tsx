import { useState } from "react";
import { projectLabel, type ArchiveReason, type ProjectNames } from "@parks-and-recs/core";
import {
  archiveDay,
  archivedAgoWords,
  ARCHIVE_PAGE,
  archiveReasonWords,
  filterArchived,
  moreWords,
  projectColour,
  type ArchiveDay,
  type ArchivedRow,
} from "../office-model/index.ts";

/** "v0.17.0" from a row that a release finished ("Published v0.17.0"); nothing for any other row. */
const publishedVersionOf = (row: ArchivedRow["row"]): string | undefined =>
  row.stateWords.startsWith("Published ") ? row.stateWords.slice("Published ".length) : undefined;

const DAYS: readonly ArchiveDay[] = ["Today", "Yesterday", "Earlier"];

/** The reason filter's words are the short ones from the drawing; the rows keep the full words. */
const REASON_CHIPS: readonly (readonly [ArchiveReason, string])[] = [
  ["ended", "Thread ended"],
  ["quiet", "No news for 4 hours"],
  ["published", "Release published"],
  ["merged", "Pull request merged"],
  ["closed", "Pull request closed"],
];

function Chips<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  readonly label: string;
  readonly options: readonly (readonly [T, string])[];
  readonly value: T;
  readonly onPick: (v: T) => void;
}) {
  return (
    <div className="archive-filter" role="group" aria-label={label}>
      <span className="archive-filter-label">{label}</span>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          className="archive-chip"
          aria-pressed={v === value}
          onClick={() => {
            onPick(v);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/**
 * The Archive page (clear-stale-approvals, drawing section 14): work that no longer needs you, grouped by day, with
 * its own project and reason filters. Both start on All every time the page opens and are not remembered. Rows only
 * read: a title, links to the pull request and thread, what it was waiting for, why it is here and when. No
 * Approve, no Allow, nothing to clear by hand. A row leaves by itself when its thread speaks again.
 */
export function ArchiveTab({
  archived,
  names,
  now,
}: {
  readonly archived: readonly ArchivedRow[];
  readonly names: ProjectNames;
  readonly now: number;
}) {
  const [project, setProject] = useState("all");
  const [reason, setReason] = useState<ArchiveReason | "all">("all");
  const [pages, setPages] = useState(1);
  const filtered = filterArchived(archived, { project, reason });
  const shown = filtered.slice(0, ARCHIVE_PAGE * pages);
  const more = moreWords(filtered.length, shown.length);
  const projects = [...new Set(archived.map((a) => a.row.project))];
  const reset = () => {
    setProject("all");
    setReason("all");
    setPages(1);
  };
  const total = archived.length;
  const noun = (n: number) => `${String(n)} ${n === 1 ? "item" : "items"}`;
  const note =
    total === 0
      ? "nothing yet"
      : filtered.length === total
        ? `${noun(total)}, newest first`
        : `${String(filtered.length)} of ${noun(total)}`;

  return (
    <section className="page archive-page" aria-label="Archive">
      <div className="archive-card">
        <div className="archive-head">
          <h2>Archive</h2>
          <span className="archive-note">{note}</span>
        </div>
        <p className="lede">
          Work that no longer needs you. It comes back by itself if its thread speaks again.
        </p>
        {total === 0 ? (
          <div className="archive-empty">
            <b>Nothing archived</b>
            Work that no longer needs you will show here.
          </div>
        ) : (
          <>
            <Chips
              label="Project"
              options={[
                ["all", "All projects"],
                ...projects.map((p) => [p, projectLabel(p, names)] as const),
              ]}
              value={project}
              onPick={(v) => {
                setProject(v);
                setPages(1);
              }}
            />
            <Chips
              label="Reason"
              options={[["all", "Any reason"], ...REASON_CHIPS]}
              value={reason}
              onPick={(v) => {
                setReason(v);
                setPages(1);
              }}
            />
            {filtered.length === 0 ? (
              <div className="archive-empty">
                <b>Nothing matches these filters</b>
                <button type="button" className="archive-more" onClick={reset}>
                  Show all
                </button>
              </div>
            ) : (
              <>
                {DAYS.map((day) => {
                  const rows = shown.filter((a) => archiveDay(a.at, now) === day);
                  if (rows.length === 0) return null;
                  return (
                    <div key={day}>
                      <h3 className="archive-day">{day}</h3>
                      <ul className="archive-list">
                        {rows.map(({ row, reason: why, at }) => (
                          <li key={row.key} className="archive-row">
                            <div>
                              <div className="archive-name">{row.title}</div>
                              <div className="archive-meta">
                                <span
                                  className="project"
                                  style={{ backgroundColor: projectColour(row.project) }}
                                >
                                  {projectLabel(row.project, names)}
                                </span>
                                {why !== "published" && <span>Was: {row.stateWords}</span>}
                              </div>
                            </div>
                            <div className="archive-side">
                              <span className="archive-why">
                                {archiveReasonWords(why, publishedVersionOf(row))}
                              </span>
                              <span>{archivedAgoWords(at, now)}</span>
                              <span className="archive-links">
                                {row.links.pullRequest !== undefined && (
                                  <a
                                    className="link-pill"
                                    href={row.links.pullRequest.href}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                  >
                                    {row.links.pullRequest.badge}
                                  </a>
                                )}
                                {row.links.release !== undefined && (
                                  <a
                                    className="link-pill"
                                    href={row.links.release}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                  >
                                    Release
                                  </a>
                                )}
                                {row.links.thread !== undefined && (
                                  <a
                                    className="link-pill"
                                    href={row.links.thread}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                  >
                                    Thread
                                  </a>
                                )}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {more !== undefined && (
                  <button
                    type="button"
                    className="archive-more"
                    onClick={() => {
                      setPages(pages + 1);
                    }}
                  >
                    {more}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
