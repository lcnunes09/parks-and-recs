import { describe, expect, it } from "vitest";
import { placeForSeat } from "../view/places.ts";
import { DOOR, pathBetween, pathLength, pointAlong, WALK_SPEED, type Point } from "./paths.ts";
import { SPOTS } from "./spots.ts";
import { MAX_WAIT, SPACE, stride, type Walking } from "./space.ts";

/** An open stretch of floor in the middle of the room, away from furniture. */
const FROM: Point = { x: -4, z: 3.2 };
const TO: Point = { x: -4, z: 0.2 };
const straight: Walking = { route: [FROM, TO], walked: 0 };
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Walks one-second steps until the route ends or `seconds` pass; returns every position. */
function walkAll(
  others: readonly Point[],
  seconds = 20,
  start: Walking = straight,
  at: Point = FROM,
): Point[] {
  const seen = [at];
  let here = at;
  let walking = start;
  for (let i = 0; i < seconds * 4; i += 1) {
    ({ at: here, walking } = stride(here, walking, WALK_SPEED / 4, 0.25, others, 0));
    seen.push(here);
    if (walking.walked >= pathLength(walking.route)) break;
  }
  return seen;
}

describe("stride", () => {
  it("walks the route as before when nobody is in the way", () => {
    const { at, walking } = stride(FROM, straight, 1, 1, [], 0);

    expect(at).toEqual({ x: -4, z: 2.2 });
    expect(walking.walked).toBe(1);
  });

  it("Nobody walks through anyone: steps around someone standing in the way, and still arrives", () => {
    const blocker = { x: -4, z: 1.7 };
    const path = walkAll([blocker]);

    expect(Math.min(...path.map((p) => gap(p, blocker)))).toBeGreaterThanOrEqual(0.3); // shoulders may brush, bodies never overlap
    expect(path.at(-1)).toEqual(TO);
  });

  it("ignores people behind or beside the walker, and anyone past the end of the route", () => {
    for (const other of [
      { x: -4, z: 3.6 }, // behind
      { x: -3.1, z: 2.9 }, // to the side, beyond the cone
      { x: -4, z: -0.2 }, // past the destination
    ]) {
      expect(
        stride(FROM, { route: [FROM, TO], walked: 2.8 }, 0.1, 0.1, [other], 0).walking.walked,
      ).toBeCloseTo(2.9);
    }
    expect(stride(FROM, straight, 0.5, 0.5, [{ x: -3.1, z: 2.9 }], 0).walking.route).toEqual(straight.route);
  });

  it("Never stuck: with no room to step aside it waits, then carries on within a few seconds", () => {
    // Between two desks there is no room either side, so the walker can only wait.
    const blocker = { x: -4, z: 2.9 };
    const boxed: (p: Point) => boolean = () => false;
    let here = FROM;
    let walking = straight;
    let waitedFor = 0;
    while (here === FROM && waitedFor < 10) {
      ({ at: here, walking } = stride(here, walking, 0.25, 0.25, [blocker], 0, boxed));
      waitedFor += 0.25;
    }

    expect(waitedFor).toBeGreaterThan(MAX_WAIT - 0.5);
    expect(waitedFor).toBeLessThanOrEqual(MAX_WAIT + 0.25);
  });

  it("Never walks in place: someone standing just past a corner of the route cannot trap the walker", () => {
    // The route turns at (-4, 0.2) and the walker comes up to that corner with someone standing just beyond
    // it. Stepping aside must not lead back to the corner, or the walker steps aside again and again, forever.
    const start = { x: -2.3, z: -2.4 };
    const route: Walking = {
      route: [start, { x: -2.425, z: -1.2 }, { x: -0.675, z: -1.2 }, { x: 7.45, z: -2.25 }],
      walked: 0,
    };
    // One-second moves, as the office takes them.
    let here = start;
    let walking = route;
    let seconds = 0;
    while (walking.walked < pathLength(walking.route) && seconds < 60) {
      ({ at: here, walking } = stride(here, walking, WALK_SPEED, 1, [{ x: -1.87, z: -1.2 }], 0));
      seconds += 1;
    }

    expect(here).toEqual({ x: 7.45, z: -2.25 });
    expect(seconds).toBeLessThan(15);
  });

  it("Never walks in place: wherever someone stands along the real routes, the walker arrives in time", () => {
    // From each desk's neighbour to every other place, with a person standing on or beside the route at a
    // few points. Arriving takes the walk, plus at most a few seconds of waiting and stepping aside.
    const places = [
      placeForSeat(0),
      placeForSeat(4),
      placeForSeat(9),
      ...SPOTS.flatMap((s) => s.seats),
      DOOR,
    ];
    const late: string[] = [];
    for (const a of places) {
      for (const b of places) {
        const route = pathBetween(a, b, 0);
        const length = pathLength(route);
        if (length < 2) continue;
        for (const fraction of [0.1, 0.3, 0.6, 0.9]) {
          for (const sideways of [-0.4, 0, 0.4]) {
            const c = pointAlong(route, length * fraction);
            const d = pointAlong(route, length * fraction + 0.1);
            const norm = Math.hypot(d.x - c.x, d.z - c.z) || 1;
            const blocker = {
              x: c.x - ((d.z - c.z) / norm) * sideways,
              z: c.z + ((d.x - c.x) / norm) * sideways,
            };
            let here: Point = a;
            let walking: Walking = { route, walked: 0 };
            let seconds = 0;
            while (walking.walked < pathLength(walking.route) && seconds < 600) {
              ({ at: here, walking } = stride(here, walking, WALK_SPEED, 1, [blocker], 0));
              seconds += 1;
            }
            if (seconds > length / WALK_SPEED + 4 * MAX_WAIT)
              late.push(`${JSON.stringify(a)}>${JSON.stringify(b)} ${String(fraction)} ${String(sideways)}`);
          }
        }
      }
    }
    expect(late).toEqual([]);
  });

  it("keeps its personal-space numbers as the proposal says", () => {
    expect(SPACE).toBe(0.6);
    expect(MAX_WAIT).toBe(3);
  });
});
