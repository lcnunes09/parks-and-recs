import { describe, expect, it } from "vitest";
import { lagTolerantTimeout } from "./lag-tolerant-timeout.ts";

/** Timers the test fires by hand, so "the office was frozen" is just a clock that jumped before the timer ran. */
function manual() {
  let clock = 1_000_000;
  const pending: { run: () => void; id: number }[] = [];
  const deferred: (() => void)[] = [];
  let next = 1;
  return {
    now: () => clock,
    advance: (ms: number) => {
      clock += ms;
    },
    setTimer: (run: () => void) => {
      const id = next++;
      pending.push({ run, id });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimer: (handle: ReturnType<typeof setTimeout>) => {
      const at = pending.findIndex((p) => p.id === (handle as unknown as number));
      if (at >= 0) pending.splice(at, 1);
    },
    fire: () => {
      pending.shift()?.run();
      // The deferred step runs when the office has had one turn: here, right after the timer.
      const steps = deferred.splice(0);
      for (const step of steps) step();
    },
    /** Fires the timer but holds the deferred step, to look at what happens in between. */
    fireOnly: () => pending.shift()?.run(),
    runDeferred: () => {
      for (const step of deferred.splice(0)) step();
    },
    defer: (run: () => void) => {
      deferred.push(run);
    },
    count: () => pending.length,
  };
}

describe("lagTolerantTimeout", () => {
  it("gives up when the time limit really passes", () => {
    const t = manual();
    const { signal } = lagTolerantTimeout({ limitMs: 10_000, ...t });
    t.advance(10_000);
    t.fire();
    expect(signal.aborted).toBe(true);
    expect((signal.reason as Error).name).toBe("TimeoutError");
  });

  it("does not count a freeze of the office: the timer fires late, so the wait starts again", () => {
    const t = manual();
    const { signal } = lagTolerantTimeout({ limitMs: 10_000, ...t });
    t.advance(38_000); // the office was frozen; GitHub's reply is waiting to be read
    t.fire();
    expect(signal.aborted).toBe(false);
    expect(t.count()).toBe(1);
    t.advance(10_000);
    t.fire();
    expect(signal.aborted).toBe(true);
  });

  it("forgives a freeze that ended only half a second after the limit was due", () => {
    const t = manual();
    const { signal } = lagTolerantTimeout({ limitMs: 10_000, ...t });
    t.advance(10_500);
    t.fire();
    expect(signal.aborted).toBe(false);
  });

  it("lets a waiting reply be read once before an on-time limit is called a timeout", () => {
    const t = manual();
    const { signal, done } = lagTolerantTimeout({ limitMs: 10_000, ...t });
    t.advance(10_000);
    t.fireOnly();
    expect(signal.aborted).toBe(false); // the limit is up, but the office has not yet had its turn
    done(); // the waiting reply was read in that turn
    t.runDeferred();
    expect(signal.aborted).toBe(false);
  });

  it("forgives a freeze only a few times, so a reply that never comes still ends", () => {
    const t = manual();
    const { signal } = lagTolerantTimeout({ limitMs: 10_000, ...t });
    for (let i = 0; i < 10 && !signal.aborted; i += 1) {
      t.advance(40_000);
      t.fire();
    }
    expect(signal.aborted).toBe(true);
  });

  it("stops its timer when the call is done", () => {
    const t = manual();
    const { done } = lagTolerantTimeout({ limitMs: 10_000, ...t });
    expect(t.count()).toBe(1);
    done();
    expect(t.count()).toBe(0);
  });
});
