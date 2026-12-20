import { ARCHIVE_AFTER_MS, type ArchiveReason } from "@parks-and-recs/core";

/** Why work is in the Archive, in plain words (clear-stale-approvals). */
export function archiveReasonWords(reason: ArchiveReason): string {
  switch (reason) {
    case "merged":
      return "Pull request merged";
    case "closed":
      return "Pull request closed without merging";
    case "ended":
      return "Thread ended";
    case "quiet":
      return `No news for ${String(ARCHIVE_AFTER_MS / 3_600_000)} hours`;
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
