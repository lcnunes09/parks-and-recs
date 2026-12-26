/**
 * A time limit for one GitHub call that does not count the office's own freezes.
 *
 * `AbortSignal.timeout` counts wall-clock time. When the office stops answering for a while (busy on its one main
 * thread), the limit's timer is run before the waiting reply is read, so a fast reply looks like a timeout. This timer
 * notices when it fires much later than it was due: that lateness is the office's own freeze, not GitHub's silence, so
 * the wait starts again (a few times at most, so a reply that never comes still ends).
 */
const LATE_MS = 1_000;
const MOST_RESTARTS = 3;

export interface LagTolerantTimeoutDeps {
  readonly limitMs: number;
  readonly now: () => number;
  readonly setTimer?: (run: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
}

export function lagTolerantTimeout(deps: LagTolerantTimeoutDeps): { signal: AbortSignal; done: () => void } {
  const setTimer = deps.setTimer ?? setTimeout;
  const clearTimer = deps.clearTimer ?? clearTimeout;
  const controller = new AbortController();
  let restarts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = (): void => {
    const due = deps.now() + deps.limitMs;
    timer = setTimer(() => {
      const late = deps.now() - due;
      if (late > LATE_MS && restarts < MOST_RESTARTS) {
        restarts += 1;
        start();
        return;
      }
      controller.abort(new DOMException("The operation timed out.", "TimeoutError"));
    }, deps.limitMs);
    // A pending limit must never keep the office alive on its own.
    (timer as { unref?: () => void }).unref?.();
  };
  start();
  return {
    signal: controller.signal,
    done: () => {
      if (timer !== undefined) clearTimer(timer);
    },
  };
}
