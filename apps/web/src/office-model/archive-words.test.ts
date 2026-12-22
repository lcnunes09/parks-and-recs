import { describe, expect, it } from "vitest";
import type { ArchiveReason } from "@parks-and-recs/core";
import {
  archiveDay,
  archivedAgoWords,
  archiveReasonWords,
  ARCHIVE_PAGE,
  filterArchived,
  moreWords,
} from "./archive-words.ts";
import type { ArchivedRow } from "./thread-panel.ts";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 19, 12);

describe("the Archive in words", () => {
  it("says why, in the owner's terms and never as an approval it did not see", () => {
    expect(archiveReasonWords("merged")).toBe("Pull request merged");
    expect(archiveReasonWords("closed")).toBe("Pull request closed without merging");
    expect(archiveReasonWords("quiet")).toBe("No news for 4 hours");
    expect(archiveReasonWords("quiet", undefined, 45 * 60_000)).toBe("No news for 45 minutes");
    expect(archiveReasonWords("quiet", undefined, 4 * HOUR)).toBe("No news for 4 hours");
    expect(archiveReasonWords("quiet", undefined, HOUR)).toBe("No news for 1 hour");
    expect(archiveReasonWords("published", "v0.17.0")).toBe("Published v0.17.0");
    expect(archiveReasonWords("published")).toBe("Release published");
  });

  it("says how long ago it moved", () => {
    expect(archivedAgoWords(NOW - 30_000, NOW)).toBe("Archived just now");
    expect(archivedAgoWords(NOW - 5 * 60_000, NOW)).toBe("Archived 5 min ago");
    expect(archivedAgoWords(NOW - HOUR, NOW)).toBe("Archived 1 h ago");
    expect(archivedAgoWords(NOW - 50 * HOUR, NOW)).toBe("Archived 2 d ago");
  });
});

describe("the Archive page: days, filters and pages", () => {
  // Built from local dates, because "today" is the computer's own day.
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
  const now = at(19, 12);

  it("groups by the computer's own calendar day: Today, Yesterday, Earlier", () => {
    expect(archiveDay(at(19, 0), now)).toBe("Today");
    expect(archiveDay(at(18, 23), now)).toBe("Yesterday");
    expect(archiveDay(at(18, 0), now)).toBe("Yesterday");
    expect(archiveDay(at(17, 23), now)).toBe("Earlier");
    expect(archiveDay(at(1, 8), now)).toBe("Earlier");
  });

  const item = (project: string, reason: ArchiveReason): ArchivedRow => ({
    reason,
    at: now,
    row: {
      key: `${project}-${reason}`,
      title: "t",
      project,
      phase: "needs",
      state: "needs",
      stateWords: "w",
      steps: [],
      links: {},
    },
  });
  const rows = [item("a", "quiet"), item("a", "merged"), item("b", "quiet"), item("b", "closed")];

  it("filters by project and by reason, and both start on All", () => {
    expect(filterArchived(rows, { project: "all", reason: "all" })).toHaveLength(4);
    expect(filterArchived(rows, { project: "a", reason: "all" })).toHaveLength(2);
    expect(filterArchived(rows, { project: "all", reason: "quiet" })).toHaveLength(2);
    expect(filterArchived(rows, { project: "b", reason: "quiet" }).map((r) => r.row.key)).toEqual([
      "b-quiet",
    ]);
    expect(filterArchived(rows, { project: "a", reason: "closed" })).toEqual([]);
  });

  it("shows the next page of 20, and says how many are left", () => {
    expect(ARCHIVE_PAGE).toBe(20);
    expect(moreWords(34, 20)).toBe("Show 14 more");
    expect(moreWords(60, 20)).toBe("Show 20 more");
    expect(moreWords(20, 20)).toBeUndefined();
  });
});
