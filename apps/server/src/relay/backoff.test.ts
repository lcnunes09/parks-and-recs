import { describe, expect, it } from "vitest";
import {
  BACKOFF_STEPS_MS,
  failureDelay,
  MAX_RETRY_AFTER_MS,
  RelayUnavailableError,
  retryAfterMs,
} from "./backoff.ts";

describe("failureDelay", () => {
  it("starts at 30 s and grows with each failure in a row, up to 10 minutes", () => {
    expect([1, 2, 3, 4, 5, 6, 50].map((n) => failureDelay(n))).toEqual([
      30_000, 60_000, 120_000, 300_000, 600_000, 600_000, 600_000,
    ]);
    expect(BACKOFF_STEPS_MS.at(-1)).toBe(600_000);
  });

  it("obeys the relay when it asks for a longer wait, never a shorter one", () => {
    expect(failureDelay(1, new RelayUnavailableError(503, 900_000))).toBe(900_000);
    expect(failureDelay(5, new RelayUnavailableError(503, 5_000))).toBe(600_000);
    expect(failureDelay(1, new Error("offline"))).toBe(30_000);
  });
});

describe("retryAfterMs", () => {
  it("reads whole seconds, capped at an hour, and ignores anything else", () => {
    expect(retryAfterMs("900")).toBe(900_000);
    expect(retryAfterMs("999999")).toBe(MAX_RETRY_AFTER_MS);
    expect(retryAfterMs(null)).toBeUndefined();
    expect(retryAfterMs("Wed, 21 Oct 2026 07:28:00 GMT")).toBeUndefined();
    expect(retryAfterMs("-5")).toBeUndefined();
  });
});
