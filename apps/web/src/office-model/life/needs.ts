/**
 * An agent's four needs, each from 0 (empty) to 1 (full), like a light version of the Sims. Pure numbers with
 * no clock inside: callers say how many seconds passed, so tests can replay an hour in one line.
 */
export const NEED_IDS = ["energy", "coffee", "fun", "company"] as const;
export type NeedId = (typeof NEED_IDS)[number];
export type Needs = Readonly<Record<NeedId, number>>;

export const FULL: Needs = { energy: 1, coffee: 1, fun: 1, company: 1 };

const HOUR = 3600;

/** How much of each need one hour of work uses. Coffee goes fastest, company slowest. */
const USED_PER_HOUR_WORKING: Needs = { energy: 0.3, coffee: 0.4, fun: 0.25, company: 0.2 };

/** Not working is restful, so needs drop at a third of the speed. */
const RESTING_FACTOR = 1 / 3;

/** A spot fills its need from empty to full in about ten minutes. */
const FILLED_PER_SECOND = 1 / 600;

const clamp = (level: number): number => Math.min(1, Math.max(0, level));

/** Needs after `seconds` of work (`busy`) or of not working. Returns new needs; the input is untouched. */
export function decay(needs: Needs, seconds: number, busy: boolean): Needs {
  const factor = (seconds / HOUR) * (busy ? 1 : RESTING_FACTOR);
  return {
    energy: clamp(needs.energy - USED_PER_HOUR_WORKING.energy * factor),
    coffee: clamp(needs.coffee - USED_PER_HOUR_WORKING.coffee * factor),
    fun: clamp(needs.fun - USED_PER_HOUR_WORKING.fun * factor),
    company: clamp(needs.company - USED_PER_HOUR_WORKING.company * factor),
  };
}

/** One need's level. The only place that reads a need by name, so the lookup is checked once. */
export function level(needs: Needs, need: NeedId): number {
  // eslint-disable-next-line security/detect-object-injection -- need is typed as one of the four NeedIds
  return needs[need];
}

/** Needs after `seconds` doing the activity that fills `need`. Only that need changes. */
export function fill(needs: Needs, need: NeedId, seconds: number): Needs {
  return { ...needs, [need]: clamp(level(needs, need) + FILLED_PER_SECOND * seconds) };
}

/** A level in one word, for the card's bars and for screen readers. */
export function needWord(level: number): "low" | "okay" | "full" {
  if (level < 0.34) return "low";
  if (level < 0.75) return "okay";
  return "full";
}
