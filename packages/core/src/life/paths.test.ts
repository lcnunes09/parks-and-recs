import { describe, expect, it } from "vitest";
import { placeForSeat } from "../view/places.ts";
import { DOOR, pathBetween, pathLength, pointAlong, wallsFor, type Point } from "./paths.ts";
import { SPOTS } from "./spots.ts";

/** True when segment a–b crosses segment c–d (touching ends do not count). */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function hitsAWall(path: readonly Point[], wings: number): boolean {
  return path.slice(1).some((b, i) => {
    const a = path.at(i) ?? b;
    return wallsFor(wings).some(([c, d]) => crosses(a, b, c, d));
  });
}

const CEO_SPOT: Point = { x: 9.2, z: 7.2 };

function everyPlace(wings: number): Point[] {
  const desks = Array.from({ length: 12 + wings * 8 }, (_, seat) => placeForSeat(seat));
  return [...desks, ...SPOTS.flatMap((spot) => spot.seats), DOOR, CEO_SPOT];
}

describe("paths", () => {
  it("a straight line from a desk to the park would go through a wall (so routes matter)", () => {
    const park = SPOTS.find((s) => s.id === "park")?.seats[0] ?? DOOR;
    expect(hitsAWall([placeForSeat(4), park], 0)).toBe(true);
  });

  // Every pair of places, up to about 2,300 routes: slow under coverage in CI, so it gets more time.
  it.each([0, 1, 2])(
    "never walks through a wall between any two places, with %i wings",
    { timeout: 30_000 },
    (wings) => {
      const places = everyPlace(wings);
      for (const from of places) {
        for (const to of places) {
          const path = pathBetween(from, to, wings);
          expect(path[0]).toEqual(from);
          expect(path.at(-1)).toEqual(to);
          expect(hitsAWall(path, wings)).toBe(false);
        }
      }
    },
  );

  it("walks straight across the room when nothing is in the way", () => {
    // Open floor between the planning rug and the café.
    const from = { x: -9, z: -7 };
    const to = { x: -2, z: -7 };

    expect(pathBetween(from, to, 0)).toEqual([from, to]);
  });

  it("goes out through the front door to reach the lakeside park", () => {
    const park = SPOTS.find((s) => s.id === "park")?.seats[0] ?? DOOR;
    const path = pathBetween(placeForSeat(0), park, 0);
    // Where the walk crosses the front wall (z = 11), it is inside the door gap, x 1.6 to 4.4.
    const crossings = path.slice(1).flatMap((b, i) => {
      const a = path.at(i) ?? b;
      if ((a.z - 11) * (b.z - 11) >= 0) return [];
      return [a.x + ((11 - a.z) / (b.z - a.z)) * (b.x - a.x)];
    });
    // Walking past the building's corner outside also passes z = 11, but beyond the wall's end (x -14).
    const throughTheFront = crossings.filter((x) => Math.abs(x) <= 14);

    expect(throughTheFront).toHaveLength(1);
    expect(throughTheFront[0]).toBeGreaterThan(1.6);
    expect(throughTheFront[0]).toBeLessThan(4.4);
  });

  it("measures a path's length", () => {
    expect(
      pathLength([
        { x: 0, z: 0 },
        { x: 3, z: 4 },
        { x: 3, z: 0 },
      ]),
    ).toBe(9);
  });

  it("finds the point a given distance along a route, and stops at its end", () => {
    const route = [
      { x: 0, z: 0 },
      { x: 4, z: 0 },
      { x: 4, z: 4 },
    ];

    expect(pointAlong(route, 2)).toEqual({ x: 2, z: 0 });
    expect(pointAlong(route, 6)).toEqual({ x: 4, z: 2 });
    expect(pointAlong(route, 99)).toEqual({ x: 4, z: 4 });
  });
});

describe("remembered routes", () => {
  it("gives the very same route the second time, without working it out again", () => {
    const desk = placeForSeat(4);
    const from = { x: desk.x, z: desk.z };
    const cafe = SPOTS.find((spot) => spot.id === "cafe")?.seats[0] ?? DOOR;

    const first = pathBetween(from, cafe, 1);
    expect(pathBetween(from, cafe, 1)).toBe(first);
    expect(pathBetween({ ...from }, { ...cafe }, 1)).toBe(first);
  });

  it("still finds the right route after it has forgotten old ones", () => {
    const desk = placeForSeat(4);
    const from = { x: desk.x, z: desk.z };
    const before = pathBetween(from, DOOR, 0);
    // More trips than it remembers, so the store is emptied and starts again. Short steps out on the lawn, far from
    // walls and furniture, so each one is quick to work out.
    for (let i = 0; i < 2_100; i += 1) pathBetween({ x: i / 100, z: 60 }, { x: i / 100, z: 61 }, 0);

    expect(pathBetween(from, DOOR, 0)).toEqual(before);
  });
});
