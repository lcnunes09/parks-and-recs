import { describe, expect, it } from "vitest";
import { hashText, randomFrom, seededRandom } from "./random.ts";

describe("seededRandom", () => {
  it("gives the same numbers for the same seed, and different ones for another seed", () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    const c = seededRandom(8);
    const first = [a(), a(), a()];

    expect([b(), b(), b()]).toEqual(first);
    expect(c()).not.toBe(first[0]);
  });

  it("stays between 0 and 1", () => {
    const random = seededRandom(42);
    for (let i = 0; i < 1000; i += 1) {
      const value = random();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("randomFrom", () => {
  it("can be saved part way and picked up again, giving the same numbers from there", () => {
    const cursor = randomFrom(7);
    cursor.next();
    cursor.next();
    const saved = cursor.position();
    const rest = [cursor.next(), cursor.next()];

    const resumed = randomFrom(saved);
    expect([resumed.next(), resumed.next()]).toEqual(rest);
  });

  it("gives the same numbers as seededRandom for the same seed", () => {
    const cursor = randomFrom(9);
    const random = seededRandom(9);

    expect([cursor.next(), cursor.next()]).toEqual([random(), random()]);
  });
});

describe("hashText", () => {
  it("turns text into the same whole number every time, and other text into another", () => {
    expect(hashText("2026-12-07|office")).toBe(hashText("2026-12-07|office"));
    expect(hashText("2026-12-08|office")).not.toBe(hashText("2026-12-07|office"));
    expect(Number.isInteger(hashText(""))).toBe(true);
  });
});
