import { FREE_TIME } from "../free-time/config.ts";
import { level, NEED_IDS, type Needs } from "./needs.ts";
import type { Fill, Spot, SpotId } from "./spots.ts";

/**
 * Every spot keeps this much chance, however full its need is, so the office never looks scripted.
 */
const ALWAYS_POSSIBLE = 0.15;

/**
 * How much a free agent wants a spot: (1 − need level)² + 0.15, for the emptiest need the spot fills, scaled
 * by how fast it fills it (a café snack counts for less than lunch). Squaring makes an empty need pull much
 * harder than a half-empty one, so a tired agent usually rests, but not always.
 */
export function wish(needs: Needs, spot: Spot): number {
  const pull = Math.max(...spot.fills.map(({ need, rate }) => rate * (1 - level(needs, need)) ** 2));
  return pull + ALWAYS_POSSIBLE;
}

/**
 * A weighted random pick among the spots that still have room. `random` is injected (a seeded source in tests
 * and at the composition root), so the same seed always gives the same day.
 */
export function chooseSpot(
  needs: Needs,
  open: readonly Spot[],
  random: () => number,
  wished?: SpotId,
): Spot | undefined {
  const wanted = wished === undefined ? undefined : open.find((spot) => spot.id === wished);
  if (wanted !== undefined && followsWish(needs, wanted.fills, random)) return wanted;
  const weights = open.map((spot) => wish(needs, spot));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let ticket = random() * total;
  for (const [i, spot] of open.entries()) {
    ticket -= weights.at(i) ?? 0;
    if (ticket < 0) return spot;
  }
  return open.at(-1);
}

/** A need this low is urgent: the usual dice take over so the agent is sent where it helps. */
export const URGENT_NEED = 0.15;

/**
 * Whether a wished-for spot is used (free-time choices): not when a need is urgent and the spot does not fill
 * it, and not when the dice override (a small chance, so the office keeps surprising its owner). The random
 * draw happens only when the wish could be used, so a seeded day replays the same either way.
 */
export function followsWish(needs: Needs, fills: readonly Fill[], random: () => number): boolean {
  const urgent = NEED_IDS.filter((need) => level(needs, need) < URGENT_NEED);
  if (urgent.some((need) => !fills.some((fill) => fill.need === need))) return false;
  return random() >= FREE_TIME.diceOverride;
}
