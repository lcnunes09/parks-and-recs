import { ROOM, WING_WIDTH } from "../view/places.ts";
import { pathBetween, pathLength, WALK_SPEED, type Point } from "./paths.ts";
import { stride } from "./space.ts";
import { placeWords, type PlaceId, type SpotId } from "./spots.ts";

/**
 * You, walking around your office. Like the agents' `step`, these are pure functions with no clock: the page
 * asks for a walk (a click on the floor or "Walk to" from the keyboard) and moves time on once a second.
 */
export type CeoPlace = "desk" | SpotId;

export type CeoPlan =
  | { readonly kind: "stand"; readonly place: CeoPlace | undefined }
  | {
      readonly kind: "walk";
      readonly place: CeoPlace | undefined;
      readonly route: readonly Point[];
      readonly walked: number;
      /** Personal space (see `space.ts`). */
      readonly waited?: number;
      readonly aside?: number;
    };

export interface CeoLife {
  readonly at: Point;
  readonly plan: CeoPlan;
}

/** Where you stand in your corner office (the same spot the room drew you at before). */
export const CEO_HOME: Point = { x: 9.2, z: 7.2 };

/** Where you stand when you visit a spot: next to it, so you never take an agent's seat. */
export const CEO_VISITS = {
  desk: CEO_HOME,
  cafe: { x: 0, z: -8.4 },
  sofa: { x: -13.4, z: 0.8 }, // beside the arm, by the coffee table: clear of the seats and the planter
  games: { x: 9.5, z: -4.8 },
  park: { x: -19, z: 2.6 },
  lunch: { x: -19.3, z: 6.5 }, // the west end of the picnic table
} as const satisfies Readonly<Record<CeoPlace, Point>>;

const VISITS: readonly (readonly [CeoPlace, Point])[] = Object.entries(CEO_VISITS) as [CeoPlace, Point][];

export const START_CEO: CeoLife = { at: CEO_HOME, plan: { kind: "stand", place: "desk" } };

/** The grounds you can click on: the building plus the lot and park around it. */
function onTheGrounds(point: Point, wings: number): Point {
  const left = -ROOM.width / 2 - 18;
  const right = ROOM.width / 2 + wings * WING_WIDTH + 18;
  const depth = ROOM.depth / 2 + 6;
  return {
    x: Math.min(right, Math.max(left, point.x)),
    z: Math.min(depth, Math.max(-depth, point.z)),
  };
}

function walkTo(ceo: CeoLife, to: Point, place: CeoPlace | undefined, wings: number): CeoLife {
  return { ...ceo, plan: { kind: "walk", place, route: pathBetween(ceo.at, to, wings), walked: 0 } };
}

/** A click on the floor: walk there (kept on the grounds), by a route that never crosses a wall. */
export function walkCeoTo(ceo: CeoLife, point: Point, wings: number): CeoLife {
  return walkTo(ceo, onTheGrounds(point, wings), undefined, wings);
}

/** "Walk to: Café" from the keyboard, or a click on your desk. */
export function walkCeoToPlace(ceo: CeoLife, place: CeoPlace, wings: number): CeoLife {
  const visit = VISITS.find(([id]) => id === place)?.[1] ?? CEO_HOME;
  return walkTo(ceo, visit, place, wings);
}

/** You, `seconds` later. You step around `others` (agents and pets) like everyone else. */
export function stepCeo(ceo: CeoLife, seconds: number, others: readonly Point[] = [], wings = 0): CeoLife {
  const { plan } = ceo;
  if (plan.kind !== "walk") return ceo;
  const moved = stride(ceo.at, plan, WALK_SPEED * seconds, seconds, others, wings);
  if (moved.walking.walked < pathLength(moved.walking.route))
    return { at: moved.at, plan: { kind: "walk", place: plan.place, ...moved.walking } };
  return { at: plan.route.at(-1) ?? ceo.at, plan: { kind: "stand", place: plan.place } };
}

export function ceoWhere(ceo: CeoLife): { place: PlaceId | undefined; walking: boolean } {
  return { place: ceo.plan.place, walking: ceo.plan.kind === "walk" };
}

/** Where you are, for your card: "At your desk", "Walking to the café", "Out and about". */
export function ceoWords(ceo: CeoLife): string {
  const { place, walking } = ceoWhere(ceo);
  if (place === "desk") return walking ? "Walking to your desk" : "At your desk";
  if (place === undefined) return walking ? "Walking" : "Out and about";
  return placeWords(place, walking);
}
