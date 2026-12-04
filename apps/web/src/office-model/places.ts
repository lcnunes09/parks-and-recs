/**
 * Turns a desk number (from core's `assignSeats`) into a spot in the room. Pure numbers, no 3D library,
 * so the layout is unit-tested and the 3D scene only draws what it is told.
 *
 * Room units: x runs left to right, z runs back to front; one unit is about one desk wide.
 */
export type AreaId = "hot-desks" | "planning" | "build" | "ship" | "new-hires" | "wing";

export interface Place {
  readonly area: AreaId;
  readonly x: number;
  readonly z: number;
  /** Only for desks in a wing: 1 for the first wing, 2 for the next… */
  readonly wing?: number;
}

const STARTING_AREAS: readonly AreaId[] = ["hot-desks", "planning", "build", "ship"];
const AREA_SPACING = 6;
const FIRST_AREA_X = -9;
const BACK_ROW_Z = -4;
const NEW_HIRES = { first: 8, count: 4, x: -9, z: 3 } as const;
export const FIRST_WING_SEAT = NEW_HIRES.first + NEW_HIRES.count;
export const DESKS_PER_WING = 8;
/** Wings line up to the right of the main room. */
const WING = { firstX: 17, width: 10, columns: 4 } as const;

export function placeForSeat(seat: number): Place {
  if (!Number.isInteger(seat) || seat < 0) throw new Error(`${String(seat)} is not a desk number.`);

  if (seat < NEW_HIRES.first) {
    const areaIndex = Math.floor(seat / 2);
    const side = seat % 2 === 0 ? -1 : 1;
    return {
      area: STARTING_AREAS.at(areaIndex) ?? "hot-desks",
      x: FIRST_AREA_X + areaIndex * AREA_SPACING + side,
      z: BACK_ROW_Z,
    };
  }

  if (seat < FIRST_WING_SEAT) {
    const i = seat - NEW_HIRES.first;
    return { area: "new-hires", x: NEW_HIRES.x + (i % 2) * 2 - 1, z: NEW_HIRES.z + Math.floor(i / 2) * 2 };
  }

  const i = seat - FIRST_WING_SEAT;
  const wing = Math.floor(i / DESKS_PER_WING) + 1;
  const inWing = i % DESKS_PER_WING;
  const left = WING.firstX + (wing - 1) * WING.width - 3;
  return {
    area: "wing",
    wing,
    x: left + (inWing % WING.columns) * 2,
    z: Math.floor(inWing / WING.columns) * 4 - 2,
  };
}

/** How many wings the office needs so every desk has a room around it. */
export function wingsFor(seats: readonly number[]): number {
  const highest = Math.max(-1, ...seats);
  return highest < FIRST_WING_SEAT ? 0 : Math.floor((highest - FIRST_WING_SEAT) / DESKS_PER_WING) + 1;
}
