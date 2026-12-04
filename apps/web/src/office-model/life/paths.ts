import { ROOM, WING_WIDTH } from "../places.ts";

/**
 * Walking routes. The room is mostly open floor, so most walks are a straight line. Only the outer walls and
 * the low glass walls of your corner office are in the way; routes around them go through a few hallway
 * points (the front door, the office doorway and the building's corners). A tiny shortest-path search picks
 * the route, so adding a wall or a wing needs no new special cases.
 */
export interface Point {
  readonly x: number;
  readonly z: number;
}

export type Wall = readonly [Point, Point];

const HALF_W = ROOM.width / 2;
const HALF_D = ROOM.depth / 2;
/** The front door's gap in the glass wall, from x 1.6 to 4.4 (see `scene/Building.tsx`). */
const DOOR_GAP = { from: 1.6, to: 4.4 } as const;
/** Just inside the front door: where shifts start and end. */
export const DOOR: Point = { x: 3, z: HALF_D - 1 };
/** Far enough outside the walls to walk round the building. */
const OUTSIDE = 1.5;

const p = (x: number, z: number): Point => ({ x, z });

/** Every wall, as straight segments, for an office with this many wings. */
export function wallsFor(wings: number): readonly Wall[] {
  const right = HALF_W + wings * WING_WIDTH;
  return [
    [p(-HALF_W, -HALF_D), p(right, -HALF_D)], // back
    [p(-HALF_W, -HALF_D), p(-HALF_W, HALF_D)], // left
    [p(-HALF_W, HALF_D), p(DOOR_GAP.from, HALF_D)], // front, left of the door
    [p(DOOR_GAP.to, HALF_D), p(right, HALF_D)], // front, right of the door
    [p(right, -HALF_D), p(right, HALF_D)], // right end
    // Your corner office: its low glass walls, with the doorway at the front.
    [p(6.25, 2.55), p(HALF_W, 2.55)],
    [p(6.25, 2.55), p(6.25, 8.6)],
  ];
}

function hallwayPoints(wings: number): readonly Point[] {
  const right = HALF_W + wings * WING_WIDTH;
  const front = HALF_D + OUTSIDE;
  const back = -HALF_D - OUTSIDE;
  return [
    DOOR,
    p(3, front), // just outside the front door
    p(7.3, 9.8), // inside your office doorway
    p(5.2, 9.8), // outside your office doorway
    p(5.4, 1.9), // round the office's back corner
    p(-HALF_W - OUTSIDE, front),
    p(-HALF_W - OUTSIDE, back),
    p(right + OUTSIDE, front),
    p(right + OUTSIDE, back),
  ];
}

function crosses(a: Point, b: Point, [c, d]: Wall): boolean {
  const side = (o: Point, q: Point, r: Point) => (q.x - o.x) * (r.z - o.z) - (q.z - o.z) * (r.x - o.x);
  return side(c, d, a) * side(c, d, b) < 0 && side(a, b, c) * side(a, b, d) < 0;
}

const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.z - a.z);

/** Room units per second: a calm stroll, shared by agents, pets and you. */
export const WALK_SPEED = 1.4;

/** The point `distance` along a route; the route's end once the distance is longer than the route. */
export function pointAlong(route: readonly Point[], distance: number): Point {
  let remaining = distance;
  for (const [i, b] of route.slice(1).entries()) {
    const a = route.at(i) ?? b;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (remaining <= length) {
      const t = length === 0 ? 1 : remaining / length;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
    remaining -= length;
  }
  return route.at(-1) ?? DOOR;
}

export function pathLength(path: readonly Point[]): number {
  return path.slice(1).reduce((sum, b, i) => sum + distance(path.at(i) ?? b, b), 0);
}

/**
 * The shortest route from `from` to `to` that crosses no wall, as a list of points starting at `from` and
 * ending at `to`. Dijkstra over the two ends plus the hallway points: about ten points, so it is instant.
 */
export function pathBetween(from: Point, to: Point, wings: number): readonly Point[] {
  const walls = wallsFor(wings);
  const clear = (a: Point, b: Point) => !walls.some((wall) => crosses(a, b, wall));
  if (clear(from, to)) return [from, to];

  const nodes: readonly Point[] = [from, ...hallwayPoints(wings), to];
  const cost = new Map<Point, number>([[from, 0]]);
  const cameFrom = new Map<Point, Point>();
  const open = new Set(nodes);

  while (open.size > 0) {
    let here: Point | undefined;
    for (const node of open) {
      if ((cost.get(node) ?? Infinity) < (here ? (cost.get(here) ?? Infinity) : Infinity)) here = node;
    }
    if (here === undefined || here === to) break;
    open.delete(here);
    const sofar = cost.get(here) ?? Infinity;
    for (const there of open) {
      if (!clear(here, there)) continue;
      const through = sofar + distance(here, there);
      if (through < (cost.get(there) ?? Infinity)) {
        cost.set(there, through);
        cameFrom.set(there, here);
      }
    }
  }

  if (!cameFrom.has(to)) return [from, to];
  const route: Point[] = [to];
  for (let step = cameFrom.get(to); step !== undefined; step = cameFrom.get(step)) route.unshift(step);
  return route;
}
