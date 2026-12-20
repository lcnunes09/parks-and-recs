import { useState } from "react";
import {
  archivedAgoWords,
  archiveReasonWords,
  projectColour,
  type ArchivedRow,
} from "../office-model/index.ts";
import { projectLabel, type ProjectNames } from "@parks-and-recs/core";

/**
 * The Archive menu (clear-stale-approvals): work that no longer needs you, kept in view but out of every count.
 * It starts closed, shows how many it holds, and its rows only read: no Approve, no Allow, no buttons to clear.
 * Work comes back to the home list by itself when its thread speaks again.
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
  if (archived.length === 0) return null;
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
        <ul className="archive-list">
          {archived.map(({ row, reason, at }) => (
            <li key={row.key}>
              <span className="archive-name">{row.title}</span>
              <span className="project" style={{ backgroundColor: projectColour(row.project) }}>
                {projectLabel(row.project, names)}
              </span>
              <span className="archive-why">
                {archiveReasonWords(reason)} · {archivedAgoWords(at, now)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
