import { level, type Needs } from "./needs.ts";
import type { Spot } from "./spots.ts";

/**
 * Every spot keeps this much chance, however full its need is, so the office never looks scripted.
 */
const ALWAYS_POSSIBLE = 0.15;

/**
 * How much a free agent wants a spot: (1 − need level)² + 0.15. Squaring makes an empty need pull much harder
 * than a half-empty one, so a tired agent usually rests, but not always.
 */
export function wish(needs: Needs, spot: Spot): number {
  return (1 - level(needs, spot.fills)) ** 2 + ALWAYS_POSSIBLE;
}

/**
 * A weighted random pick among the spots that still have room. `random` is injected (a seeded source in tests
 * and at the composition root), so the same seed always gives the same day.
 */
export function chooseSpot(needs: Needs, open: readonly Spot[], random: () => number): Spot | undefined {
  const weights = open.map((spot) => wish(needs, spot));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let ticket = random() * total;
  for (const [i, spot] of open.entries()) {
    ticket -= weights.at(i) ?? 0;
    if (ticket < 0) return spot;
  }
  return open.at(-1);
}
