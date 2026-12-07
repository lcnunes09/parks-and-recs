import { ROOM, WING_WIDTH } from "../view/places.ts";
import { furnitureFor, insideAny, type Piece } from "./obstacles.ts";

/**
 * Walking routes. The room is mostly open floor, so many walks are a straight line. The outer walls, the low
 * glass walls of your corner office and the furniture (planters, plants, desks…, see `obstacles.ts`) are in
 * the way; routes around them go through a few hallway points and the corners of each piece of furniture. A
 * small shortest-path search picks the route, so adding a wall, a wing or a plant needs no new special cases.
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

/** How far people and pets keep from furniture: about half a body. */
const BODY = 0.2;
/** Corner points sit a little further out than that, so a route round a corner never touches it. */
const ROUND_CORNER = 0.45;

/**
 * True when the straight walk a–b goes through the piece grown by BODY. Clips the walk to the rectangle
 * (Liang–Barsky) and checks that the clipped part runs through its inside, so walking along an edge or
 * touching a corner is fine but cutting across, even exactly corner to corner, is not.
 */
function blocks(piece: Piece, a: Point, b: Point): boolean {
  const halfW = piece.w / 2 + BODY;
  const halfD = piece.d / 2 + BODY;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let enter = 0;
  let leave = 1;
  for (const [step, room] of [
    [-dx, a.x - (piece.x - halfW)],
    [dx, piece.x + halfW - a.x],
    [-dz, a.z - (piece.z - halfD)],
    [dz, piece.z + halfD - a.z],
  ] as const) {
    if (step === 0) {
      if (room < 0) return false;
    } else if (step < 0) enter = Math.max(enter, room / step);
    else leave = Math.min(leave, room / step);
  }
  if (enter >= leave) return false;
  const t = (enter + leave) / 2;
  const mid = p(a.x + dx * t, a.z + dz * t);
  return Math.abs(mid.x - piece.x) < halfW - 1e-6 && Math.abs(mid.z - piece.z) < halfD - 1e-6;
}

function corners(piece: Piece): Point[] {
  const dx = piece.w / 2 + ROUND_CORNER;
  const dz = piece.d / 2 + ROUND_CORNER;
  return [
    p(piece.x - dx, piece.z - dz),
    p(piece.x + dx, piece.z - dz),
    p(piece.x + dx, piece.z + dz),
    p(piece.x - dx, piece.z + dz),
  ];
}

/**
 * A wall made 1 cm longer at each end, so walls that meet at a corner overlap. Without this, a route aimed
 * exactly at a corner touches both walls without crossing either, and slips out of the building.
 */
function sealed([a, b]: Wall): Wall {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const ux = ((b.x - a.x) / length) * 0.01;
  const uz = ((b.z - a.z) / length) * 0.01;
  return [p(a.x - ux, a.z - uz), p(b.x + ux, b.z + uz)];
}

interface Graph {
  readonly clear: (a: Point, b: Point) => boolean;
  readonly nodes: readonly Point[];
  /** Which nodes can see each other in a straight line, worked out once per office size. */
  readonly sees: ReadonlyMap<Point, readonly Point[]>;
}

const graphs = new Map<number, Graph>();

/** The walls, the furniture and the walking graph for an office with this many wings (built once, then kept). */
function graphFor(wings: number): Graph {
  const known = graphs.get(wings);
  if (known) return known;
  const furniture = furnitureFor(wings);
  const walls = wallsFor(wings).map(sealed);
  const clear = (a: Point, b: Point) =>
    !walls.some((wall) => crosses(a, b, wall)) && !furniture.some((piece) => blocks(piece, a, b));
  // Furniture corners count only inside the building: one outside would let a route slip past a wall's end.
  const right = HALF_W + wings * WING_WIDTH;
  const indoors = (at: Point) => at.x > -HALF_W && at.x < right && at.z > -HALF_D && at.z < HALF_D;
  const nodes = [...hallwayPoints(wings), ...furniture.flatMap(corners).filter(indoors)].filter(
    (node) => !insideAny(node, furniture, BODY),
  );
  const sees = new Map(nodes.map((a) => [a, nodes.filter((b) => b !== a && clear(a, b))]));
  const graph = { clear, nodes, sees };
  graphs.set(wings, graph);
  return graph;
}

/** True when someone can walk straight from `a` to `b` without crossing a wall or furniture. */
export function walkable(a: Point, b: Point, wings: number): boolean {
  return graphFor(wings).clear(a, b);
}

/**
 * The shortest route from `from` to `to` that crosses no wall or furniture, as a list of points starting at
 * `from` and ending at `to`. Dijkstra over the two ends plus the hallway and furniture-corner points.
 */
export function pathBetween(from: Point, to: Point, wings: number): readonly Point[] {
  const key = `${String(wings)}:${String(from.x)},${String(from.z)}>${String(to.x)},${String(to.z)}`;
  const known = routes.get(key);
  if (known !== undefined) return known;
  const route = shortestRoute(from, to, wings);
  if (routes.size >= MAX_ROUTES) routes.clear();
  routes.set(key, route);
  return route;
}

/**
 * Routes already worked out, by exact start, end and office size. Most trips repeat (desk to café and back), and
 * the answer for the same points is always the same, so the office can replay a whole day quickly.
 */
const routes = new Map<string, readonly Point[]>();
const MAX_ROUTES = 2_000;

function shortestRoute(from: Point, to: Point, wings: number): readonly Point[] {
  const { clear, nodes, sees } = graphFor(wings);
  if (clear(from, to)) return [from, to];

  const neighbours = (here: Point): readonly Point[] => {
    if (here === from) return [...nodes.filter((n) => clear(from, n)), ...(clear(from, to) ? [to] : [])];
    const near = sees.get(here) ?? [];
    return clear(here, to) ? [...near, to] : near;
  };

  const cost = new Map<Point, number>([[from, 0]]);
  const cameFrom = new Map<Point, Point>();
  const done = new Set<Point>();
  for (;;) {
    let here: Point | undefined;
    for (const [node, c] of cost) {
      if (!done.has(node) && (here === undefined || c < (cost.get(here) ?? Infinity))) here = node;
    }
    if (here === undefined || here === to) break;
    done.add(here);
    const sofar = cost.get(here) ?? Infinity;
    for (const there of neighbours(here)) {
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
