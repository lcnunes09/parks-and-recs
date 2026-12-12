import { describe, expect, it } from "vitest";
import { stripHeight } from "./use-strip-height.ts";

describe("stripHeight: what a squeezed Chat needs for its header row and the newest two messages", () => {
  it("adds the card's chrome, the header row and the span of the newest two messages", () => {
    expect(stripHeight({ chrome: 14, head: 30, first: 100, last: 202 })).toBe(14 + 30 + 102);
  });

  it("rounds up, so a fraction of a pixel never lets the third message peek in", () => {
    expect(stripHeight({ chrome: 13.5, head: 29.2, first: 0, last: 100.4 })).toBe(144);
  });

  it("counts a negative margin on the header row as less chrome", () => {
    expect(stripHeight({ chrome: 8, head: 30, first: 0, last: 90 })).toBe(128);
  });
});
