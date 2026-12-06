/** A seeded random source whose place in its sequence can be saved and picked up again (see `randomFrom`). */
export interface RandomCursor {
  /** The next number in [0, 1). */
  readonly next: () => number;
  /** Where the sequence has got to: `randomFrom(position)` carries on from exactly here. */
  readonly position: () => number;
}

/**
 * A seeded random source (mulberry32) that starts at `position`. The office keeps the position with each saved
 * moment of the day, so it can replay from there and draw the very same numbers again.
 */
export function randomFrom(position: number): RandomCursor {
  let a = position >>> 0;
  return {
    next: () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    position: () => a,
  };
}

/**
 * A seeded random source (mulberry32): the same seed gives the same numbers on every computer. The scenery
 * and office life use it so the office looks the same on every reload and tests can repeat a run.
 */
export function seededRandom(seed: number): () => number {
  return randomFrom(seed).next;
}

/** Text to a whole number (FNV-1a, 32 bits): the same text gives the same number on every computer. */
export function hashText(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}
