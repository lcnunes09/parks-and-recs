/** Quiet periods are minutes long, so checking every 15 seconds is accurate enough and cheap. */
export const QUIET_CHECK_INTERVAL_MS = 15_000;

/** Calls `tick` on a fixed interval (for quiet-period checks). Returns a function that stops it. */
export function startTicker(tick: () => void, intervalMs = QUIET_CHECK_INTERVAL_MS): () => void {
  const timer = setInterval(tick, intervalMs);
  // Do not keep the process alive just for this timer.
  timer.unref();
  return () => {
    clearInterval(timer);
  };
}
