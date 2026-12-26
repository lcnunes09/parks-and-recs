import type { Point } from "../life/paths.ts";

/**
 * Free standing places for an activity the office has no place for (pose "stand", no props). They sit in the
 * open floor of the main room; a test checks none is inside furniture. A new row is a new place.
 */
export const FLOOR_POINTS: readonly Point[] = [
  { x: -9, z: 2 },
  { x: -6.5, z: 2 },
  { x: -3, z: 2 },
  { x: 0, z: 2 },
  { x: 3.5, z: 2 },
  { x: 6.5, z: 2 },
  { x: 9.5, z: 2 },
  { x: -2, z: -1 },
  { x: 3, z: -1 },
];

/** How close a second activity may stand to a first. */
export const FLOOR_ROOM = 1.4;
