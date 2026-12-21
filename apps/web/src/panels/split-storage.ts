import { SHARE_MAX, SHARE_MIN } from "./left-column-sizes.ts";

/** The one value kept on this computer: Threads' share of the room, in percent. Nothing is sent anywhere. */
export const SPLIT_KEY = "parks-and-recs.threads-share";

/** Saved values are trusted only as numbers inside the range the handle can announce. */
const inRange = (percent: number): boolean =>
  Number.isFinite(percent) && percent >= SHARE_MIN * 100 && percent <= SHARE_MAX * 100;

/** The saved share (0 to 1), or undefined when nothing usable is saved. Never throws: storage can be blocked. */
export function readSplit(): number | undefined {
  try {
    const text = localStorage.getItem(SPLIT_KEY);
    // Only digits, with at most one dot: anything else (words, "70%", exponents) is not something we saved.
    if (text === null || text === "" || !/^[0-9.]+$/.test(text)) return undefined;
    const percent = Number(text);
    return inRange(percent) ? percent / 100 : undefined;
  } catch {
    return undefined;
  }
}

/** Remember a share. A value the handle could not produce is not saved. Blocked storage is ignored. */
export function saveSplit(share: number): void {
  const percent = Math.round(share * 1000) / 10;
  if (!inRange(percent)) return;
  try {
    localStorage.setItem(SPLIT_KEY, String(percent));
  } catch {
    // Blocked storage: the split simply is not remembered.
  }
}

/** Forget the saved share (reset). */
export function clearSplit(): void {
  try {
    localStorage.removeItem(SPLIT_KEY);
  } catch {
    // Nothing to clear if storage is blocked.
  }
}
