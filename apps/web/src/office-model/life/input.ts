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
