import { describe, expect, it } from "vitest";
import { isClick, lifeSeed } from "./input.ts";

describe("isClick", () => {
  it("Dragging is not walking: only a press that moved less than 4 px is a click", () => {
    expect(isClick(0)).toBe(true);
    expect(isClick(3.9)).toBe(true);
    expect(isClick(4)).toBe(false);
    expect(isClick(40)).toBe(false);
  });
});

describe("lifeSeed", () => {
  it("uses a whole-number life-seed from the address, so screenshots can repeat a day", () => {
    expect(lifeSeed("?life-seed=7", 123)).toBe(7);
  });

  it("falls back to the given seed (the page-load time) for anything else", () => {
    for (const search of [
      "",
      "?other=1",
      "?life-seed=",
      "?life-seed=abc",
      "?life-seed=1.5",
      "?life-seed=-3",
    ]) {
      expect(lifeSeed(search, 123)).toBe(123);
    }
  });
});
