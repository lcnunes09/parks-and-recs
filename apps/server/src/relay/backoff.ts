/**
 * How long to wait after the relay fails, when it fails again and again. The first wait is short, so a blip costs
 * nothing, and each next one is longer, so a relay that is down (or out of its daily allowance) is not asked
 * every half minute by every computer and every cloud session.
 */
export const BACKOFF_STEPS_MS = [30_000, 60_000, 120_000, 300_000, 600_000] as const;
/** However long the relay asks for, the office tries again within this time. */
export const MAX_RETRY_AFTER_MS = 60 * 60_000;

/** The relay answered, but cannot do the work now (a 5xx). It may say how long to wait (`Retry-After`). */
export class RelayUnavailableError extends Error {
  readonly retryAfterMs: number | undefined;

  constructor(status: number, retryAfterMs?: number) {
    super(`relay answered ${String(status)}`);
    this.name = "RelayUnavailableError";
    this.retryAfterMs = retryAfterMs;
  }
}

/** `Retry-After` as the relay sends it: whole seconds. Anything else means "no advice". */
export function retryAfterMs(header: string | null): number | undefined {
  if (header === null || !/^\d{1,6}$/.test(header)) return undefined;
  return Math.min(Number(header) * 1_000, MAX_RETRY_AFTER_MS);
}

/** The wait after the `failures`-th failure in a row (1 for the first): the longer of the step and the relay's advice. */
export function failureDelay(failures: number, error?: unknown): number {
  const step = BACKOFF_STEPS_MS[Math.min(Math.max(failures, 1), BACKOFF_STEPS_MS.length) - 1] ?? 30_000;
  const advice = error instanceof RelayUnavailableError ? (error.retryAfterMs ?? 0) : 0;
  return Math.max(step, advice);
}

/** Throws the right error for an answer that is not a success. */
export function unavailable(response: Response): RelayUnavailableError {
  return new RelayUnavailableError(response.status, retryAfterMs(response.headers.get("retry-after")));
}
