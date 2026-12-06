import { describe, expect, it } from "vitest";
import { decay, fill, FULL, level, NEED_IDS, needWord, type Needs } from "./needs.ts";

const HOUR = 3600;
const HALF: Needs = { energy: 0.5, coffee: 0.5, hunger: 0.5, fun: 0.5, company: 0.5 };

describe("needs", () => {
  it("has five needs: energy, coffee, hunger, fun and company", () => {
    expect(NEED_IDS).toEqual(["energy", "coffee", "hunger", "fun", "company"]);
  });

  it("Work is tiring: after an hour of work all five needs are lower", () => {
    const after = decay(FULL, HOUR, true);

    for (const id of NEED_IDS) expect(level(after, id)).toBeLessThan(level(FULL, id));
  });

  it("drops more slowly while the agent is not working", () => {
    const busy = decay(FULL, HOUR, true);
    const free = decay(FULL, HOUR, false);

    for (const id of NEED_IDS) expect(level(free, id)).toBeGreaterThan(level(busy, id));
  });

  it("Needs fill up: time at the café raises coffee and leaves the others alone", () => {
    const after = fill(HALF, "coffee", 60);

    expect(after.coffee).toBeGreaterThan(HALF.coffee);
    expect({ ...after, coffee: HALF.coffee }).toEqual(HALF);
  });

  it("Mid-morning: an hour of work drops hunger about as much as energy", () => {
    const after = decay(FULL, HOUR, true);
    expect(Math.abs(after.hunger - after.energy)).toBeLessThan(0.05);
  });

  it("the lunch rush makes hunger, and only hunger, drop faster", () => {
    const normal = decay(FULL, HOUR, true);
    const rush = decay(FULL, HOUR, true, 3);
    expect(1 - rush.hunger).toBeCloseTo(3 * (1 - normal.hunger));
    expect({ ...rush, hunger: 0 }).toEqual({ ...normal, hunger: 0 });
  });

  it("fills at a share of the usual speed: a snack fills hunger slower than lunch", () => {
    expect(fill(HALF, "hunger", 60, 0.3).hunger - 0.5).toBeCloseTo(
      0.3 * (fill(HALF, "hunger", 60).hunger - 0.5),
    );
  });

  it("never goes below empty or above full", () => {
    expect(decay(FULL, 100 * HOUR, true)).toEqual({ energy: 0, coffee: 0, hunger: 0, fun: 0, company: 0 });
    expect(fill(HALF, "fun", 100 * HOUR).fun).toBe(1);
  });

  it("does not change the needs it was given (it returns new ones)", () => {
    const before = { ...HALF };
    decay(HALF, HOUR, true);
    fill(HALF, "energy", 60);

    expect(HALF).toEqual(before);
  });

  it("says each level in words, for screen readers", () => {
    expect(needWord(0.1)).toBe("low");
    expect(needWord(0.5)).toBe("okay");
    expect(needWord(0.9)).toBe("full");
  });
});
