/*
 * When the office looks for waiting updates (automatic-updates, "The office checks regularly and cheaply"): when it
 * starts, then about every six hours, spread so your computers do not all ask GitHub at one moment, and soon after
 * waking from sleep. Pure, so the timing is tested without waiting.
 */

/** The regular check: every 6 hours. */
export const CHECK_EVERY_MS = 6 * 60 * 60_000;

/** The wait until the next regular check, spread by up to 10% using an injected random value in [0, 1). */
export function nextCheckDelay(random: () => number): number {
  return Math.round(CHECK_EVERY_MS * (1 + 0.1 * random()));
}

/**
 * Whether a check is due. Asked often (every few minutes) rather than waiting one long timer: a computer that slept
 * through its time answers "due" as soon as it wakes, because the clock moved on while no timer could fire.
 */
export function checkIsDue(lastCheckMs: number | undefined, nowMs: number, delayMs: number): boolean {
  return lastCheckMs === undefined || nowMs - lastCheckMs >= delayMs;
}
