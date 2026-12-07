/** What `repeat` hands back: a way to stop, and a way to bring the next run forward. */
export interface Repeating {
  stop(): void;
  /**
   * Makes the next run happen within `afterMs`, unless one is due sooner (cloud-status-in-real-time: news on an open
   * line). A burst of nudges gathers into one run at the first nudge's time. A nudge while the step is running
   * means one more run straight after it, never two at once.
   */
  nudge(afterMs: number): void;
}

/**
 * Runs `step` again and again until stopped, waiting as long as each run says (in milliseconds). Shared by the
 * relay collector and forwarder so both stop the same way.
 */
export function repeat(step: () => Promise<number>, firstWaitMs = 0): Repeating {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dueAt = Date.now() + firstWaitMs;
  let running = false;
  let nudgedFor: number | undefined;
  let stopped = false;

  const schedule = (wait: number) => {
    if (timer) clearTimeout(timer);
    dueAt = Date.now() + wait;
    timer = setTimeout(() => void loop(), wait);
  };
  const loop = async () => {
    running = true;
    const wait = await step();
    running = false;
    if (stopped) return;
    const soonest = nudgedFor === undefined ? wait : Math.min(wait, nudgedFor);
    nudgedFor = undefined;
    schedule(soonest);
  };
  schedule(firstWaitMs);

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
    nudge(afterMs) {
      if (stopped) return;
      if (running) {
        nudgedFor = Math.min(nudgedFor ?? afterMs, afterMs);
        return;
      }
      if (Date.now() + afterMs < dueAt) schedule(afterMs);
    },
  };
}
