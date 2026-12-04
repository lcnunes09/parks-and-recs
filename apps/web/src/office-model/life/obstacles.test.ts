import { describe, expect, it } from "vitest";
import { placeForSeat } from "../places.ts";
import { deskTop, furnitureFor, insideAny } from "./obstacles.ts";
import { DOOR, pathBetween, type Point } from "./paths.ts";
import { PET_SPOTS } from "./pets.ts";
import { SPOTS } from "./spots.ts";

const CEO_SPOT: Point = { x: 9.2, z: 7.2 };

function everyPlace(wings: number): Point[] {
  const desks = Array.from({ length: 12 + wings * 8 }, (_, seat) => placeForSeat(seat));
  return [...desks, ...SPOTS.flatMap((spot) => spot.seats), ...PET_SPOTS, DOOR, CEO_SPOT];
}

/** True when the straight walk a–b passes through the piece's footprint (sampled every 5 cm). */
function walksThrough(a: Point, b: Point, wings: number): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05);
  return Array.from({ length: steps + 1 }, (_, i) => i / steps).some((t) =>
    insideAny({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, furnitureFor(wings), 0),
  );
}

describe("furniture in the way", () => {
  it("knows the planters, plants, café, game corner, sofa back and every desk", () => {
    const pieces = furnitureFor(0);
    expect(pieces.length).toBeGreaterThan(25);
    expect(insideAny({ x: -8.5, z: 0.4 }, pieces, 0)).toBe(true); // the long planter by the sofa
    expect(insideAny({ x: 5.6, z: 3.5 }, pieces, 0)).toBe(true); // a plant
    expect(insideAny(deskTop(placeForSeat(0)), pieces, 0)).toBe(true); // the first desk's top
  });

  it.each([0, 1])("leaves every seat, desk chair, pet spot and the door free, with %i wings", (wings) => {
    for (const place of everyPlace(wings)) expect(insideAny(place, furnitureFor(wings), 0.15)).toBe(false);
  });

  it("walks round the long planter instead of through it", () => {
    const planning = placeForSeat(2);
    const build = placeForSeat(4);
    const path = pathBetween(planning, build, 0);
    expect(path.length).toBeGreaterThan(2);
  });

  it.each([0, 1])("never walks through furniture between any two places, with %i wings", (wings) => {
    const places = everyPlace(wings);
    for (const from of places) {
      for (const to of places) {
        const path = pathBetween(from, to, wings);
        const hit = path.slice(1).some((b, i) => walksThrough(path.at(i) ?? b, b, wings));
        expect(hit, `${JSON.stringify(from)} → ${JSON.stringify(to)}`).toBe(false);
      }
    }
  });
});
