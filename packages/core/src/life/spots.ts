import type { NeedId } from "./needs.ts";

/**
 * The places free agents can go, as one table (Open/Closed: a new spot is a new row, not a new `if`). The seat
 * positions match the furniture drawn by `scene/Building.tsx` and `scene/Lot.tsx`, in the same room units as
 * `places.ts` (x left to right, z back to front).
 */
export type SpotId = "cafe" | "sofa" | "games" | "park" | "lunch";
/** "doing" is an activity of an agent's own choosing on the floor (free-time choices), not one of the spots. */
export type PlaceId = SpotId | "desk" | "door" | "doing";
export type SpotPose = "sit" | "stand" | "play";

export interface Seat {
  readonly x: number;
  readonly z: number;
  /** The turn (radians) of the person in this seat. */
  readonly facing: number;
}

export interface Fill {
  readonly need: NeedId;
  readonly rate: number;
}

const only = (need: NeedId): readonly Fill[] => [{ need, rate: 1 }];

export interface Spot {
  readonly id: SpotId;
  /** How the spot is named in sentences: "At the café". */
  readonly words: string;
  /** The needs that time here fills, each at a share (`rate`) of the usual speed. */
  readonly fills: readonly Fill[];
  /** How many people fit; equal to `seats.length`. */
  readonly capacity: number;
  readonly pose: SpotPose;
  readonly seats: readonly Seat[];
}

// Turns, as for desks in places.ts: a turn of θ points the face along (−sin θ, −cos θ).
const FACE_RIGHT = -Math.PI / 2; // towards +x
const FACE_LEFT = Math.PI / 2; // towards −x
const FACE_FRONT = Math.PI; // towards +z, out into the room
const FACE_BACK = 0; // towards −z

export const SPOTS: readonly Spot[] = [
  {
    id: "cafe",
    words: "the café",
    // Coffee, and a snack: hunger fills at a third of the lunch table's speed.
    fills: [
      { need: "coffee", rate: 1 },
      { need: "hunger", rate: 0.3 },
    ],
    capacity: 4,
    pose: "sit",
    // Two café tables at x = ±2.5, each with a chair on either side.
    seats: [
      { x: -3.45, z: -6.2, facing: FACE_RIGHT },
      { x: -1.55, z: -6.2, facing: FACE_LEFT },
      { x: 1.55, z: -6.2, facing: FACE_RIGHT },
      { x: 3.45, z: -6.2, facing: FACE_LEFT },
    ],
  },
  {
    id: "sofa",
    words: "the sofa corner",
    fills: only("energy"),
    capacity: 3,
    pose: "sit",
    seats: [
      { x: -12.4, z: -0.9, facing: FACE_FRONT },
      { x: -11.6, z: -0.9, facing: FACE_FRONT },
      { x: -10.8, z: -0.9, facing: FACE_FRONT },
    ],
  },
  {
    id: "games",
    words: "the game corner",
    fills: only("fun"),
    capacity: 2,
    pose: "play",
    // Either end of the ping-pong table, facing each other.
    seats: [
      { x: 7.5, z: -6.5, facing: FACE_RIGHT },
      { x: 11.5, z: -6.5, facing: FACE_LEFT },
    ],
  },
  {
    id: "park",
    words: "the lakeside park",
    fills: only("energy"),
    capacity: 2,
    pose: "sit",
    // The bench by the lake, outside the front door and round to the left, looking out over the water.
    seats: [
      { x: -19.5, z: 4, facing: FACE_BACK },
      { x: -18.5, z: 4, facing: FACE_BACK },
    ],
  },
  {
    id: "lunch",
    words: "the lunch table",
    fills: only("hunger"),
    capacity: 4,
    pose: "sit",
    // A picnic table in the park, east of the bench, with two seats on each long side facing across it.
    seats: [
      { x: -18.1, z: 5.85, facing: FACE_FRONT },
      { x: -16.9, z: 5.85, facing: FACE_FRONT },
      { x: -18.1, z: 7.15, facing: FACE_BACK },
      { x: -16.9, z: 7.15, facing: FACE_BACK },
    ],
  },
];

/** The picnic table's middle, where the room draws it (see `scene/Lot.tsx`). */
export const LUNCH_TABLE = { x: -17.5, z: 6.5 } as const;

export function spotById(id: SpotId): Spot {
  const spot = SPOTS.find((s) => s.id === id);
  if (!spot) throw new Error(`No spot called ${id}.`);
  return spot;
}

/** True while fewer than `capacity` people are at (or walking to) the spot. */
export function hasRoom(spot: Spot, occupants: number): boolean {
  return occupants < spot.capacity;
}

/** "At the café", "Walking to the lakeside park", "At the desk", "Walking to the front door". */
export function placeWords(place: PlaceId, walking: boolean): string {
  if (place === "doing") return walking ? "Walking over" : "Doing something";
  const name = place === "desk" ? "the desk" : place === "door" ? "the front door" : spotById(place).words;
  return `${walking ? "Walking to" : "At"} ${name}`;
}
