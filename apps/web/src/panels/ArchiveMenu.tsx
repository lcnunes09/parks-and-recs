import { useState } from "react";
import {
  archivedAgoWords,
  archiveReasonWords,
  projectColour,
  type ArchivedRow,
} from "../office-model/index.ts";
import { projectLabel, type ProjectNames } from "@parks-and-recs/core";

/** How many archived rows show before "Show N more", so a long Archive cannot fill the column. */
export const ARCHIVE_SHOWN = 8;

/**
 * The Archive menu (clear-stale-approvals, drawing section 12): work that no longer needs you, kept in view but out
 * of every count. It starts closed, shows how many it holds, and its rows only read: a title, links to the pull
 * request and thread, what it was waiting for, why it is here and when. No Approve, no Allow, nothing to clear by
 * hand. Work comes back to the home list by itself when its thread speaks again.
 */
export function ArchiveMenu({
  archived,
  names,
  now,
}: {
  readonly archived: readonly ArchivedRow[];
  readonly names: ProjectNames;
  readonly now: number;
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  if (archived.length === 0) return null;
  const shown = all ? archived : archived.slice(0, ARCHIVE_SHOWN);
  const rest = archived.length - shown.length;
  return (
    <section className="archive-menu" aria-label="Archive">
      <button
        type="button"
        className="archive-h"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="chevron" aria-hidden="true">
          {open ? "▾" : "▸"}
        </span>
        <span className="archive-title">Archive</span>
        <span className="archive-count">{archived.length}</span>
      </button>
      {open && (
        <>
          <p className="archive-hint">
            Work that no longer needs you. It comes back by itself if its thread speaks again.
          </p>
          <ul className="archive-list">
            {shown.map(({ row, reason, at }) => (
              <li key={row.key}>
                <div className="archive-top">
                  <span className="archive-name">{row.title}</span>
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
                </div>
                <div className="archive-meta">
                  <span className="project" style={{ backgroundColor: projectColour(row.project) }}>
                    {projectLabel(row.project, names)}
                  </span>
                  <span>Was: {row.stateWords}</span>
                </div>
                <div className="archive-why">
                  {archiveReasonWords(reason)} · {archivedAgoWords(at, now)}
                </div>
              </li>
            ))}
          </ul>
          {rest > 0 && (
            <button
              type="button"
              className="archive-more"
              onClick={() => {
                setAll(true);
              }}
            >
              {`Show ${String(rest)} more`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
