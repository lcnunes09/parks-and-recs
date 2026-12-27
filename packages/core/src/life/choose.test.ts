import { describe, expect, it } from "vitest";
import { seededRandom } from "../view/random.ts";
import { chooseSpot, followsWish } from "./choose.ts";
import type { Needs } from "./needs.ts";
import { SPOTS, spotById, type SpotId } from "./spots.ts";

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

describe("chooseSpot with a wish", () => {
  const FINE: Needs = { energy: 0.8, coffee: 0.8, hunger: 0.8, fun: 0.8, company: 0.8 };
  const never = () => 0.99; // the dice never override
  const always = () => 0; // the dice always override

  it("uses the wished-for spot when it has room and nothing is urgent", () => {
    expect(chooseSpot(FINE, SPOTS, never, "games")?.id).toBe("games");
  });

  it("ignores a wish for a spot that is full (not in the open list)", () => {
    const open = SPOTS.filter((spot) => spot.id !== "games");
    expect(chooseSpot(FINE, open, never, "games")?.id).not.toBe("games");
  });

  it("an urgent need the wished spot does not fill hands over to the dice", () => {
    const hungry: Needs = { ...FINE, hunger: 0.05 };
    const picks = new Set<SpotId>();
    const random = seededRandom(3);
    for (let i = 0; i < 200; i += 1) picks.add(chooseSpot(hungry, SPOTS, random, "games")?.id ?? "cafe");
    expect(picks.size).toBeGreaterThan(1);
    expect(followsWish(hungry, spotById("lunch").fills, never)).toBe(true);
    expect(followsWish(hungry, spotById("games").fills, never)).toBe(false);
  });

  it("a small chance that the dice override", () => {
    expect(chooseSpot(FINE, SPOTS, always, "games")).toBeDefined();
    expect(followsWish(FINE, spotById("games").fills, always)).toBe(false);
  });
});
