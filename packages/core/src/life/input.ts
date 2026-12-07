/** How far (in screen pixels) a press may move and still count as a click, not a camera drag. */
const CLICK_PIXELS = 4;

/** True for a click; false once the pointer moved far enough to be turning or panning the camera. */
export function isClick(movedPixels: number): boolean {
  return movedPixels < CLICK_PIXELS;
}

const HELD_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * The clock office life reads the time of day from. Normally the real one; a held time such as "10:00" (the
 * office's OFFICE_LIFE_TIME, set only by the browser tests) starts today's clock at that local time instead and
 * lets it run on from there, so the design screenshots always show the same part of the day (never the lunch rush
 * by accident). Only `HH:MM` is accepted.
 */
export function lifeClock(held: string | undefined, now: () => number): () => number {
  const match = HELD_TIME.exec(held ?? "");
  if (match === null) return now;
  const started = now();
  const today = new Date(started);
  today.setHours(Number(match[1]), Number(match[2]), 0, 0);
  const offset = today.getTime() - started;
  return () => now() + offset;
}
