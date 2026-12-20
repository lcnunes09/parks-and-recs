import { describe, expect, it } from "vitest";
import { archivedAgoWords, archiveReasonWords } from "./archive-words.ts";

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 19, 12);

describe("the Archive in words", () => {
  it("says why, in the owner's terms and never as an approval it did not see", () => {
    expect(archiveReasonWords("merged")).toBe("Pull request merged");
    expect(archiveReasonWords("closed")).toBe("Pull request closed without merging");
    expect(archiveReasonWords("ended")).toBe("Thread ended");
    expect(archiveReasonWords("quiet")).toBe("No news for 4 hours");
  });

  it("says how long ago it moved", () => {
    expect(archivedAgoWords(NOW - 30_000, NOW)).toBe("Archived just now");
    expect(archivedAgoWords(NOW - 5 * 60_000, NOW)).toBe("Archived 5 min ago");
    expect(archivedAgoWords(NOW - HOUR, NOW)).toBe("Archived 1 h ago");
    expect(archivedAgoWords(NOW - 50 * HOUR, NOW)).toBe("Archived 2 d ago");
  });
});
