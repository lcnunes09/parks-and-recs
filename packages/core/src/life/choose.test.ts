import { describe, expect, it } from "vitest";
import { seededRandom } from "../view/random.ts";
import { chooseSpot } from "./choose.ts";
import type { Needs } from "./needs.ts";
import { SPOTS, type SpotId } from "./spots.ts";

const TIRED: Needs = { energy: 0.1, coffee: 0.9, hunger: 0.9, fun: 0.9, company: 0.9 };

function pickMany(needs: Needs, times: number, seed: number): Map<SpotId, number> {
  const random = seededRandom(seed);
  const counts = new Map<SpotId, number>();
  for (let i = 0; i < times; i += 1) {
    const spot = chooseSpot(needs, SPOTS, random);
    if (spot) counts.set(spot.id, (counts.get(spot.id) ?? 0) + 1);
  }
  return counts;
}

describe("chooseSpot", () => {
  it("A tired agent rests: over many breaks it most often goes to the sofa or the park", () => {
    const counts = pickMany(TIRED, 1000, 1);
    const resting = (counts.get("sofa") ?? 0) + (counts.get("park") ?? 0);

    expect(resting).toBeGreaterThan(700);
  });

  it("Not always the same choice: with the same needs it still visits every spot sometimes", () => {
    const counts = pickMany(TIRED, 1000, 2);

    expect([...counts.keys()].sort()).toEqual(["cafe", "games", "lunch", "park", "sofa"]);
  });

  it("gives the same choices for the same seed, so a test or screenshot can repeat a day", () => {
    expect(pickMany(TIRED, 50, 3)).toEqual(pickMany(TIRED, 50, 3));
  });

  it("chooses nothing when every spot is full", () => {
    expect(chooseSpot(TIRED, [], seededRandom(1))).toBeUndefined();
  });
});
