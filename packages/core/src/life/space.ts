import { pathLength, pointAlong, walkable, type Point } from "./paths.ts";

/**
 * Personal space: people and pets do not walk through each other (feelings-and-space design, decision 3).
 * Before each move, a walker looks a little way ahead. If someone stands within SPACE in front of it, it
 * steps aside around them, or waits when there is no room, but never for longer than MAX_WAIT, so two
 * walkers can never lock each other. Pure, like the rest of office life: positions in, positions out.
 */

/** How close someone in front has to be to count as in the way, in room units (about 60 cm). */
export const SPACE = 0.6;
/** How far to the side of the person in the way the walker steps. */
export const STEP_ASIDE = 0.5;
/** The longest a walker waits for someone to move before carrying on anyway, in seconds. */
export const MAX_WAIT = 3;
/** "In front" means within 60° either side of where the walker is heading. */
const AHEAD = Math.cos(Math.PI / 3);
/** How far ahead along the route the walker looks to know which way it is heading. */
const LOOK = 0.3;

/** A walk in progress: the route, how far along it is, and the personal-space bookkeeping. */
export interface Walking {
  readonly route: readonly Point[];
  readonly walked: number;
  /** Seconds spent waiting for someone to move. */
  readonly waited?: number;
  /** While `walked` is under this, the walker is stepping aside and does not look for people in the way. */
  readonly aside?: number;
}

/** Can a walker go straight from `a` to `b`? Injected in tests; the real one checks walls and furniture. */
export type Clear = (a: Point, b: Point) => boolean;

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** The route from `walked` on: where the walker is now, then the turns still ahead. */
function restOf(route: readonly Point[], walked: number): Point[] {
  const rest: Point[] = [pointAlong(route, walked)];
  let sofar = 0;
  for (const [i, b] of route.slice(1).entries()) {
    sofar += gap(route.at(i) ?? b, b);
    if (sofar > walked) rest.push(b);
  }
  return rest;
}

/** The nearest person ahead within SPACE, counting only people the walker would reach before it arrives. */
function inTheWay(at: Point, heading: Point, others: readonly Point[], left: number): Point | undefined {
  const length = gap(at, heading) || 1;
  const dx = (heading.x - at.x) / length;
  const dz = (heading.z - at.z) / length;
  let nearest: Point | undefined;
  for (const other of others) {
    const d = gap(at, other);
    if (d === 0 || d >= SPACE || d > left) continue;
    const facing = ((other.x - at.x) * dx + (other.z - at.z) * dz) / d;
    if (facing >= AHEAD && (nearest === undefined || d < gap(at, nearest))) nearest = other;
  }
  return nearest;
}

/**
 * The rest of the walk without the turns that lie within personal space of the person in the way. A turn that
 * close is where the walker was heading when it met them: going round and then back to it would put the walker
 * in front of them again, to step aside again, for ever. The walk's end is always kept.
 */
function pastThe(blocker: Point, rest: readonly Point[]): Point[] {
  const [here, ...turns] = rest;
  const kept = turns.filter((turn, i) => i === turns.length - 1 || gap(turn, blocker) >= SPACE);
  return here === undefined ? [] : [here, ...kept];
}

/** A point beside the person in the way, to the walker's right first, then its left; undefined if neither is free. */
function besides(
  at: Point,
  blocker: Point,
  next: Point,
  others: readonly Point[],
  clear: Clear,
): Point | undefined {
  const length = gap(at, blocker) || 1;
  const sideX = -(blocker.z - at.z) / length;
  const sideZ = (blocker.x - at.x) / length;
  for (const sign of [1, -1]) {
    const side = { x: blocker.x + sideX * STEP_ASIDE * sign, z: blocker.z + sideZ * STEP_ASIDE * sign };
    const roomy = others.every((other) => gap(other, side) >= STEP_ASIDE * 0.8);
    if (roomy && clear(at, side) && clear(side, next)) return side;
  }
  return undefined;
}

/** Long moves are checked in pieces this size, so a walker can never jump past someone in one tick. */
const PIECE = 0.25;

/**
 * One move of `distance` along the walk (over `seconds`), keeping personal space from `others`. Returns where
 * the walker ends up and the walk to carry on with. The page moves time on once a second, about 1.4 m, so the
 * move is checked in short pieces.
 */
export function stride(
  at: Point,
  walking: Walking,
  distance: number,
  seconds: number,
  others: readonly Point[],
  wings: number,
  clear: Clear = (a, b) => walkable(a, b, wings),
): { at: Point; walking: Walking } {
  // Arriving at once (reduced motion) needs no checks along the way.
  if (!Number.isFinite(distance)) return move(walking, distance);
  const pieces = Math.max(1, Math.ceil(distance / PIECE));
  let now = { at, walking };
  for (let i = 0; i < pieces; i += 1) {
    if (now.walking.walked >= pathLength(now.walking.route)) break;
    now = piece(now.at, now.walking, distance / pieces, seconds / pieces, others, clear);
  }
  return now;
}

function piece(
  at: Point,
  walking: Walking,
  distance: number,
  seconds: number,
  others: readonly Point[],
  clear: Clear,
): { at: Point; walking: Walking } {
  const { route, walked } = walking;
  const left = pathLength(route) - walked;
  const steppingAside = walking.aside !== undefined && walked < walking.aside;
  const blocker =
    left > 0 && !steppingAside
      ? inTheWay(at, pointAlong(route, walked + Math.min(LOOK, left)), others, left)
      : undefined;

  if (blocker !== undefined) {
    const ahead = pastThe(blocker, restOf(route, walked));
    const side = besides(at, blocker, ahead.at(1) ?? ahead[0] ?? at, others, clear);
    if (side !== undefined) {
      const detour = [at, side, ...ahead.slice(1)];
      return move({ route: detour, walked: 0, aside: gap(at, side) }, distance);
    }
    const waited = (walking.waited ?? 0) + seconds;
    if (waited < MAX_WAIT) return { at, walking: { ...walking, waited } };
    // Waited long enough: carry on, keeping the count so it does not wait again for the same person.
    return move({ ...walking, waited }, distance);
  }
  const { waited: _waited, ...moving } = walking;
  return move(moving, distance);
}

function move(walking: Walking, distance: number): { at: Point; walking: Walking } {
  const walked = walking.walked + distance;
  return { at: pointAlong(walking.route, walked), walking: { ...walking, walked } };
}
