/** How far (in screen pixels) a press may move and still count as a click, not a camera drag. */
const CLICK_PIXELS = 4;

/** True for a click; false once the pointer moved far enough to be turning or panning the camera. */
export function isClick(movedPixels: number): boolean {
  return movedPixels < CLICK_PIXELS;
}

/**
 * The seed for office life. Normally the page-load time, so each visit plays out differently; a
 * `?life-seed=7` in the address fixes it, so the design screenshots and browser tests can repeat a day.
 * Only a non-negative whole number is accepted.
 */
export function lifeSeed(search: string, fallback: number): number {
  const value = new URLSearchParams(search).get("life-seed");
  return value !== null && /^\d{1,9}$/.test(value) ? Number(value) : fallback;
}

const HELD_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * The clock office life reads the time of day from. Normally the real one; a `?life-time=10:00` in the address
 * starts today's clock at that local time instead and lets it run on from there, so the design screenshots
 * always show the same part of the day (never the lunch rush by accident). Only `HH:MM` is accepted.
 */
export function lifeClock(search: string, now: () => number): () => number {
  const match = HELD_TIME.exec(new URLSearchParams(search).get("life-time") ?? "");
  if (match === null) return now;
  const started = now();
  const held = new Date(started);
  held.setHours(Number(match[1]), Number(match[2]), 0, 0);
  const offset = held.getTime() - started;
  return () => now() + offset;
}
