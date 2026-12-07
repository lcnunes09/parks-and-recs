/** A clock and a one-shot timer that a test moves by hand, so no test waits for real seconds. */
export function fakeTime(start: number) {
  let now = start;
  let next: { run: () => void; at: number } | undefined;
  return {
    now: () => now,
    later: (run: () => void, ms: number) => {
      const timer = { run, at: now + ms };
      next = timer;
      return () => {
        if (next === timer) next = undefined;
      };
    },
    /** How long until the timer fires, or undefined if none is set. */
    waiting: () => (next === undefined ? undefined : next.at - now),
    /** Moves the clock to `ms` and fires the timer if it is due (late, like a busy computer, if `ms` is past it). */
    moveTo(ms: number) {
      now = ms;
      const due = next;
      if (due !== undefined && due.at <= now) {
        next = undefined;
        due.run();
      }
    },
  };
}
