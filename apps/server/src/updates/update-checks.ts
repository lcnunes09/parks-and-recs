import { checkIsDue, nextCheckDelay } from "@parks-and-recs/core";

/*
 * Runs the update check on a schedule (automatic-updates): shortly after the office starts, then about every six
 * hours. Instead of one long timer, a short tick asks "is a check due?", so a computer that slept through its time
 * checks soon after waking. The check itself is a separate program (the updater, run from the project folder), so
 * a crash in it can never take the office down. Costs no tokens.
 */

export interface UpdateChecksDeps {
  /** Starts one check and resolves when it ends. Never rejects. */
  readonly run: () => Promise<void>;
  readonly now: () => number;
  readonly random: () => number;
  /** Repeats `tick` every `ms` and returns how to stop. */
  readonly every: (tick: () => void, ms: number) => () => void;
  /** The first check waits a little, so starting the office is never slowed by it. */
  readonly firstCheckAfterMs?: number;
  /** How often "is it due?" is asked. */
  readonly tickMs?: number;
}

export function startUpdateChecks(deps: UpdateChecksDeps): { stop(): void } {
  // The clock starts when the office starts, and the first wait is the short one.
  let last = deps.now();
  let delay = deps.firstCheckAfterMs ?? 30_000;
  let running = false;

  const tick = () => {
    const now = deps.now();
    if (running || !checkIsDue(last, now, delay)) return;
    running = true;
    last = now;
    delay = nextCheckDelay(deps.random);
    void deps.run().finally(() => {
      running = false;
    });
  };

  return { stop: deps.every(tick, deps.tickMs ?? 60_000) };
}
