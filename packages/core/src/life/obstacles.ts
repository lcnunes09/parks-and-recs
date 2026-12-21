import { DESKS_PER_WING, placeForSeat, ROOM, WING_WIDTH, type Place } from "../view/places.ts";
import { QUEUE_COUNTER } from "../siren/siren.ts";
import type { Point } from "./paths.ts";

/**
 * The furniture people and pets walk round, as rectangles on the floor (centre and size, in room units). The
 * plants and planters are also what `scene/Building.tsx` draws, so they cannot drift apart; the rest mirror
 * the drawn furniture's footprints. Seats are never inside a piece: a test checks every seat and pet spot.
 */
export interface Piece {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

/** Potted plants, drawn by `Plant` in `scene/Building.tsx`. */
export const PLANTS: readonly Point[] = [
  { x: -13.3, z: -10.3 },
  { x: -6.8, z: -10.3 },
  { x: 13.3, z: -1.5 },
  { x: -13.3, z: 10.3 },
  { x: 13.3, z: 10.3 },
  { x: -0.2, z: 10.3 },
  { x: 5.6, z: 3.5 },
  { x: -4.8, z: -3.2 },
  { x: 6.5, z: -3.2 },
  { x: -13.3, z: 4 },
];

/** The three plants in wing number `wing` (1, 2, …), drawn by `Wing` in `scene/Building.tsx`. */
export function wingPlants(wing: number): readonly Point[] {
  const cx = ROOM.width / 2 + (wing - 0.5) * WING_WIDTH;
  return [
    { x: cx + 5, z: -10 },
    { x: cx + 5, z: 9.5 },
    { x: cx - 5, z: 9.5 },
  ];
}

/** Low planters with shrubs, drawn by `Planter`; `across` ones run front to back. */
export const PLANTERS: readonly {
  readonly x: number;
  readonly z: number;
  readonly length: number;
  readonly across?: true;
}[] = [
  { x: -8.5, z: 0.4, length: 6.5 },
  { x: -4.6, z: -3.8, length: 4, across: true },
  { x: -4.6, z: 4.8, length: 4, across: true },
  { x: 2.2, z: 0.4, length: 5 },
];

const PLANT_SIZE = 1;
const PLANTER_WIDTH = 0.55;

/** Furniture in the main room that never moves (see `Cafe`, `GameCorner` and `Lounge` in Building.tsx). */
const FIXED: readonly Piece[] = [
  { x: 0, z: -9.7, w: 7, d: 1 }, // café counter
  { x: 4.5, z: -10.4, w: 1, d: 0.8 }, // fridge
  { x: -2.5, z: -6.2, w: 1.2, d: 1.2 }, // café tables
  { x: 2.5, z: -6.2, w: 1.2, d: 1.2 },
  { x: 9.5, z: -6.5, w: 3.2, d: 1.8 }, // ping-pong table
  { x: 7.4, z: -8.8, w: 1.1, d: 1.1 }, // bean bags
  { x: 9.6, z: -8.8, w: 1.1, d: 1.1 },
  { x: 13.1, z: -10.2, w: 1, d: 0.9 }, // arcade
  { x: -10.5, z: -10.55, w: 6, d: 0.5 }, // bookshelf
  { x: -11.6, z: -1.5, w: 3, d: 0.3 }, // sofa back (people sit on the seat in front of it)
  { x: -12.95, z: -1, w: 0.3, d: 1.1 }, // sofa arm
  { x: -11.6, z: 0.6, w: 1.4, d: 0.8 }, // coffee table
  QUEUE_COUNTER.footprint, // the queue counter outside her corner office (office-siren)
];

/** A desk's top, in the desk's own frame: in front of the chair (see `Desk` in scene/Desk.tsx). */
const DESK_TOP = { z: -0.75, w: 1.5, d: 0.85 } as const;

/** The floor under a desk's top, for the desk at `place`. */
export function deskTop(place: Place): Piece {
  // Desks in the building face left or right, so their top is turned a quarter: its width runs front to
  // back. A desk facing front or back keeps its width across.
  const sideways = Math.abs(Math.sin(place.facing)) > 0.5;
  return {
    // A point (0, z) in the desk's frame, turned by the desk's facing like the 3D group is.
    x: place.x + Math.sin(place.facing) * DESK_TOP.z,
    z: place.z + Math.cos(place.facing) * DESK_TOP.z,
    w: sideways ? DESK_TOP.d : DESK_TOP.w,
    d: sideways ? DESK_TOP.w : DESK_TOP.d,
  };
}

const deskCount = (wings: number) => 12 + wings * DESKS_PER_WING;

/** Every piece of furniture in an office with this many wings. */
export function furnitureFor(wings: number): readonly Piece[] {
  const wingTrees = Array.from({ length: wings }, (_, i) => wingPlants(i + 1)).flat();
  const plants = [...PLANTS, ...wingTrees].map(({ x, z }) => ({ x, z, w: PLANT_SIZE, d: PLANT_SIZE }));
  const planters = PLANTERS.map(({ x, z, length, across }) =>
    across ? { x, z, w: PLANTER_WIDTH, d: length } : { x, z, w: length, d: PLANTER_WIDTH },
  );
  const desks = Array.from({ length: deskCount(wings) }, (_, seat) => placeForSeat(seat)).map(deskTop);
  return [...FIXED, ...plants, ...planters, ...desks];
}

/** True when the point is inside a piece grown by `margin` on every side. */
export function insideAny(at: Point, pieces: readonly Piece[], margin: number): boolean {
  return pieces.some(
    (piece) =>
      Math.abs(at.x - piece.x) < piece.w / 2 + margin && Math.abs(at.z - piece.z) < piece.d / 2 + margin,
  );
}
