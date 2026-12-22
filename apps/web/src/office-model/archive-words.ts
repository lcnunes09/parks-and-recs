import { ARCHIVE_AFTER_MS, type ArchiveReason } from "@parks-and-recs/core";
import { publishedWords } from "./release-row-words.ts";
import type { ArchivedRow } from "./thread-panel.ts";

/** "45 minutes", "1 hour", "4 hours": the quiet period the row went by (clear-stale-rows). */
function quietWords(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${String(minutes)} minutes`;
  const hours = Math.round(minutes / 60);
  return hours === 1 ? "1 hour" : `${String(hours)} hours`;
}

/** Why work is in the Archive, in plain words (clear-stale-approvals). */
export function archiveReasonWords(reason: ArchiveReason, version?: string, quietMs?: number): string {
  switch (reason) {
    case "merged":
      return "Pull request merged";
    case "closed":
      return "Pull request closed without merging";
    case "published":
      return version === undefined ? "Release published" : publishedWords(version);
    case "quiet":
      return `No news for ${quietWords(quietMs ?? ARCHIVE_AFTER_MS)}`;
  }
}

/** "Archived 2 h ago". */
export function archivedAgoWords(at: number, now: number): string {
  const elapsed = Math.max(0, now - at);
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Archived just now";
  if (minutes < 60) return `Archived ${String(minutes)} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `Archived ${String(hours)} h ago` : `Archived ${String(Math.floor(hours / 24))} d ago`;
}

/** How many archived rows the page shows at a time, and how many each "Show N more" adds. */
export const ARCHIVE_PAGE = 20;

export type ArchiveDay = "Today" | "Yesterday" | "Earlier";

/** Which heading a row sits under, by the computer's own calendar day (never UTC). */
export function archiveDay(at: number, now: number): ArchiveDay {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  if (at >= startOfToday) return "Today";
  const startOfYesterday = new Date(startOfToday).setDate(new Date(startOfToday).getDate() - 1);
  return at >= startOfYesterday ? "Yesterday" : "Earlier";
}

/** The page's own two filters. "all" means no filter on that side. */
export interface ArchiveFilters {
  readonly project: string;
  readonly reason: ArchiveReason | "all";
}

export function filterArchived(rows: readonly ArchivedRow[], filters: ArchiveFilters): ArchivedRow[] {
  return rows.filter(
    (a) =>
      (filters.project === "all" || a.row.project === filters.project) &&
      (filters.reason === "all" || a.reason === filters.reason),
  );
}

/** "Show 14 more", or nothing when everything is already showing. */
export function moreWords(total: number, shown: number): string | undefined {
  const rest = total - shown;
  return rest > 0 ? `Show ${String(Math.min(rest, ARCHIVE_PAGE))} more` : undefined;
}
