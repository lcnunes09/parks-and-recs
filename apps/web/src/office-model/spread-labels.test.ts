import { describe, expect, it } from "vitest";
import { spreadLabels, type LabelBox } from "./spread-labels.ts";

const box = (id: string, left: number, top: number, width = 100, height = 20): LabelBox => ({
  id,
  left,
  top,
  width,
  height,
});

describe("spreadLabels (polish-office-ux: name tags stay readable)", () => {
  it("leaves tags that do not touch exactly where they are", () => {
    const moves = spreadLabels([box("a", 0, 0), box("b", 0, 40), box("c", 300, 0)]);
    expect(moves.size).toBe(0);
  });

  it("moves one of two stacked tags just far enough to clear the other", () => {
    const moves = spreadLabels([box("a", 0, 100), box("b", 10, 105)]);
    expect(moves.has("a")).toBe(false);
    // b sat 5px below a's top, so it drops by the tag height minus 5, plus a small gap.
    expect(moves.get("b")).toBe(20 - 5 + 2);
  });

  it("keeps three in a pile apart from each other, not only from the first", () => {
    const moves = spreadLabels([box("a", 0, 100), box("b", 0, 100), box("c", 0, 100)]);
    const tops = [100, 100 + (moves.get("b") ?? 0), 100 + (moves.get("c") ?? 0)].sort((x, y) => x - y);
    const [first = 0, second = 0, third = 0] = tops;
    expect(second - first).toBeGreaterThanOrEqual(20);
    expect(third - second).toBeGreaterThanOrEqual(20);
  });

  it("gives the same answer for the same room, whatever order the tags are listed in", () => {
    const list = [box("a", 0, 100), box("b", 5, 102), box("c", 8, 99)];
    const one = spreadLabels(list);
    const two = spreadLabels([...list].reverse());
    expect([...one.entries()].sort()).toEqual([...two.entries()].sort());
  });

  it("never moves a tag further than the cap, so it stays near its own desk", () => {
    const pile = Array.from({ length: 12 }, (_, i) => box(`t${String(i)}`, 0, 100));
    for (const dy of spreadLabels(pile, 60).values()) expect(Math.abs(dy)).toBeLessThanOrEqual(60);
  });
});
