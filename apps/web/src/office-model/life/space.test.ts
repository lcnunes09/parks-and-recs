import { describe, expect, it } from "vitest";
import { pathLength, WALK_SPEED, type Point } from "./paths.ts";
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

  it("keeps its personal-space numbers as the proposal says", () => {
    expect(SPACE).toBe(0.6);
    expect(MAX_WAIT).toBe(3);
  });
});
