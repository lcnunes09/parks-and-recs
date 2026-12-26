import { placeForSeat, type AreaId } from "../view/places.ts";
import type { Layout } from "./layout.ts";

/** Where a desk is: its place, and the spot and the way the person at it faces. */
export interface DeskSpot {
  /** `home` areas keep their old names; a grown desk is `hires` or `pod:<role>`. */
  readonly area: AreaId | "hires" | `pod:${string}`;
  readonly x: number;
  readonly z: number;
  readonly facing: number;
}

const HOME_DESK = /^home:([0-7])$/;

/**
 * Pure: the spot of a desk id (`home:3`, `hires:1:4`, `pod:builder:0:2`). A home desk is where the old numbering put
 * it, so nobody in the home office moves. A grown desk is found in the built places, and has no spot until its place
 * is built (the seat order always builds what it hands out, see `growBuilt`).
 */
export function deskSpot(desk: string, layout: Layout): DeskSpot | undefined {
  const home = HOME_DESK.exec(desk)?.[1];
  if (home !== undefined) {
    const { area, x, z, facing } = placeForSeat(Number(home));
    return { area, x, z, facing };
  }
  for (const place of layout.places) {
    const seat = place.seats.find((candidate) => candidate.id === desk);
    if (seat === undefined) continue;
    const area: DeskSpot["area"] = place.kind === "hires" ? "hires" : `pod:${place.role ?? ""}`;
    return { area, x: seat.x, z: seat.z, facing: seat.facing };
  }
  return undefined;
}
