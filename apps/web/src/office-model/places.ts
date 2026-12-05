/**
 * Turns a desk number (from core's `assignSeats`) into a spot in the room. Pure numbers, no 3D library,
 * so the layout is unit-tested and the 3D scene only draws what it is told. The layout follows the
 * prototype the owner reviewed (v3).
 *
 * Room units: x runs left to right, z runs back to front; one unit is about one desk wide.
 * `facing` is the turn (in radians) of the person sitting there.
 */
export type AreaId = "hot-desks" | "planning" | "build" | "ship" | "new-hires" | "wing" | "cloud-crew";

export interface Place {
  readonly area: AreaId;
  readonly x: number;
  readonly z: number;
  readonly facing: number;
  /** Only for desks in a wing: 1 for the first wing, 2 for the next… */
  readonly wing?: number;
}

/** The main room's size; wings are added to its right. */
export const ROOM = { width: 28, depth: 22 } as const;
export const WING_WIDTH = 12;

const LEFT = -Math.PI / 2;
const RIGHT = Math.PI / 2;

/** Desks 0–7: two per starting area, facing each other across the rug. */
const STARTING: readonly Place[] = [
  { area: "hot-desks", x: -2.3, z: -2.4, facing: LEFT },
  { area: "hot-desks", x: 1.1, z: -2.4, facing: RIGHT },
  { area: "planning", x: -11, z: -4, facing: LEFT },
  { area: "planning", x: -7, z: -4, facing: RIGHT },
  { area: "build", x: -11, z: 5, facing: LEFT },
  { area: "build", x: -7, z: 5, facing: RIGHT },
  { area: "ship", x: -2.5, z: 5.2, facing: LEFT },
  { area: "ship", x: 1.3, z: 5.2, facing: RIGHT },
];

/** Desks 8–11: the new-hires area, next to the game corner. */
const NEW_HIRES: readonly Place[] = [
  { area: "new-hires", x: 7.8, z: -2.7, facing: LEFT },
  { area: "new-hires", x: 11.6, z: -2.7, facing: RIGHT },
  { area: "new-hires", x: 7.8, z: 0, facing: LEFT },
  { area: "new-hires", x: 11.6, z: 0, facing: RIGHT },
];

export const FIRST_WING_SEAT = STARTING.length + NEW_HIRES.length;
export const DESKS_PER_WING = 8;
const WING_ROWS = [-6, -2.5, 1, 4.5] as const;

export function placeForSeat(seat: number): Place {
  if (!Number.isInteger(seat) || seat < 0) throw new Error(`${String(seat)} is not a desk number.`);
  const fixed = seat < STARTING.length ? STARTING.at(seat) : NEW_HIRES.at(seat - STARTING.length);
  if (fixed !== undefined) return fixed;

  const i = seat - FIRST_WING_SEAT;
  const wing = Math.floor(i / DESKS_PER_WING) + 1;
  const inWing = i % DESKS_PER_WING;
  const left = ROOM.width / 2 + (wing - 1) * WING_WIDTH;
  const onRight = inWing % 2 === 1;
  return {
    area: "wing",
    wing,
    x: left + (onRight ? 7 : 3.2),
    z: WING_ROWS[Math.floor(inWing / 2)] ?? 0,
    facing: onRight ? RIGHT : LEFT,
  };
}

/** How many wings the office needs so every desk has a room around it. */
export function wingsFor(seats: readonly number[]): number {
  const highest = Math.max(-1, ...seats);
  return highest < FIRST_WING_SEAT ? 0 : Math.floor((highest - FIRST_WING_SEAT) / DESKS_PER_WING) + 1;
}
