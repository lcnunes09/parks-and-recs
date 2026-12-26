import { describe, expect, it } from "vitest";
import { checkLines } from "./lines.ts";

const speakers = ["Leo", "Priya"];

describe("checkLines", () => {
  it("A good answer: keeps 2 to 4 short lines from the conversation's speakers", () => {
    const lines = [
      { speaker: "Leo", text: "This coffee is perfect." },
      { speaker: "Priya", text: "Second cup already?" },
      { speaker: "Leo", text: "Third, but who's counting." },
    ];
    expect(checkLines(lines, speakers, { min: 2, max: 4, chars: 80 })).toEqual(lines);
  });

  it("refuses the whole answer for one bad line", () => {
    const ok = { speaker: "Leo", text: "Hi." };
    const limits = { min: 2, max: 4, chars: 80 };
    expect(checkLines([ok, { speaker: "Otto", text: "Hi." }], speakers, limits)).toBeUndefined();
    expect(checkLines([ok, { speaker: "Priya", text: "x".repeat(81) }], speakers, limits)).toBeUndefined();
    expect(checkLines([ok, { speaker: "Priya", text: "one\ntwo" }], speakers, limits)).toBeUndefined();
    expect(checkLines([ok, { speaker: "Priya", text: "   " }], speakers, limits)).toBeUndefined();
    expect(
      checkLines(
        [ok, { speaker: "Priya", text: "ghp_abcdefghijklmnopqrstuvwxyz0123456789" }],
        speakers,
        limits,
      ),
    ).toBeUndefined();
    expect(checkLines([ok], speakers, limits)).toBeUndefined();
    expect(
      checkLines(
        Array.from({ length: 5 }, () => ok),
        speakers,
        limits,
      ),
    ).toBeUndefined();
  });

  it("refuses anything that is not a list of lines", () => {
    const limits = { min: 1, max: 1, chars: 160 };
    expect(checkLines("hello", speakers, limits)).toBeUndefined();
    expect(checkLines([{ speaker: "Leo" }], speakers, limits)).toBeUndefined();
    expect(checkLines([null], speakers, limits)).toBeUndefined();
  });

  it("trims the spaces around a line", () => {
    expect(
      checkLines([{ speaker: "Leo", text: "  Good night.  " }], speakers, { min: 1, max: 1, chars: 160 }),
    ).toEqual([{ speaker: "Leo", text: "Good night." }]);
  });
});

describe("checkLines refuses unsafe text for every writer", () => {
  it("drops the whole answer when a line carries a link", () => {
    expect(
      checkLines([{ speaker: "Leo", text: "Look at https://example.com" }], ["Leo"], {
        min: 1,
        max: 1,
        chars: 100,
      }),
    ).toBeUndefined();
  });
});
