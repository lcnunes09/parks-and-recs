/**
 * An agent's five needs, each from 0 (empty) to 1 (full), like a light version of the Sims. Pure numbers with
 * no clock inside: callers say how many seconds passed, so tests can replay an hour in one line.
 */
export const NEED_IDS = ["energy", "coffee", "hunger", "fun", "company"] as const;
export type NeedId = (typeof NEED_IDS)[number];
export type Needs = Readonly<Record<NeedId, number>>;

export const FULL: Needs = { energy: 1, coffee: 1, hunger: 1, fun: 1, company: 1 };

const HOUR = 3600;

/**
 * How much of each need one hour of work uses: one row per need (Open/Closed: a sixth need is one more row).
 * Coffee goes fastest, company slowest; hunger goes like energy, faster during the lunch rush.
 */
const USED_PER_HOUR_WORKING: ReadonlyMap<NeedId, number> = new Map([
  ["energy", 0.3],
  ["coffee", 0.4],
  ["hunger", 0.3],
  ["fun", 0.25],
  ["company", 0.2],
]);

/** Not working is restful, so needs drop at a third of the speed. */
const RESTING_FACTOR = 1 / 3;

/** A spot fills its need from empty to full in about ten minutes. */
const FILLED_PER_SECOND = 1 / 600;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** One need's level. The only place that reads a need by name, so the lookup is checked once. */
export function level(needs: Needs, need: NeedId): number {
  // eslint-disable-next-line security/detect-object-injection -- need is typed as one of the NeedIds
  return needs[need];
}

/** Needs with one need set to `value` (kept between empty and full). */
const withLevel = (needs: Needs, need: NeedId, value: number): Needs => ({ ...needs, [need]: clamp(value) });

/**
 * Needs after `seconds` of work (`busy`) or of not working. `hungerFactor` speeds up hunger alone, for the
 * lunch rush (see `day.ts`). Returns new needs; the input is untouched.
 */
export function decay(needs: Needs, seconds: number, busy: boolean, hungerFactor = 1): Needs {
  const hours = (seconds / HOUR) * (busy ? 1 : RESTING_FACTOR);
  return NEED_IDS.reduce((next, need) => {
    const speed = (USED_PER_HOUR_WORKING.get(need) ?? 0) * (need === "hunger" ? hungerFactor : 1);
    return withLevel(next, need, level(needs, need) - speed * hours);
  }, needs);
}

/** Needs after `seconds` doing something that fills `need` at `rate` of the usual speed. Only that need changes. */
export function fill(needs: Needs, need: NeedId, seconds: number, rate = 1): Needs {
  return withLevel(needs, need, level(needs, need) + FILLED_PER_SECOND * rate * seconds);
}

/** A level in one word, for the card's bars and for screen readers. */
export function needWord(value: number): "low" | "okay" | "full" {
  if (value < 0.34) return "low";
  if (value < 0.75) return "okay";
  return "full";
}
