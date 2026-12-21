import { describe, expect, it } from "vitest";
import { journalSince, linesSince } from "./start-log.ts";

describe("journalSince", () => {
  it("writes the restart time the way journalctl reads it, in the computer's own time", () => {
    expect(journalSince(new Date(2026, 11, 20, 20, 39, 51))).toBe("2026-12-20 20:39:51");
    expect(journalSince(new Date(2026, 0, 5, 3, 4, 9))).toBe("2026-01-05 03:04:09");
  });
});

describe("linesSince", () => {
  it("keeps only what was written after the restart, so old lines never look new", () => {
    const before = "old line one\nold line two\n";
    const after = before + "new line\n\nanother\n";
    expect(linesSince(after, Buffer.byteLength(before))).toEqual(["new line", "another"]);
  });

  it("starts from the top when the file was replaced by a shorter one", () => {
    expect(linesSince("fresh\n", 500)).toEqual(["fresh"]);
  });

  it("is empty when nothing was added", () => {
    expect(linesSince("old\n", 4)).toEqual([]);
  });
});
