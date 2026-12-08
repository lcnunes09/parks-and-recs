import { describe, expect, it, vi } from "vitest";
import { startUpdateChecks } from "./update-checks.ts";

const HOUR = 60 * 60_000;

function harness(options: { random?: number } = {}) {
  let now = 0;
  let tick: () => void = () => undefined;
  const stopped = vi.fn();
  const run = vi.fn(() => Promise.resolve());
  const checks = startUpdateChecks({
    run,
    now: () => now,
    random: () => options.random ?? 0,
    every: (fn) => {
      tick = fn;
      return stopped;
    },
  });
  const advance = async (ms: number) => {
    now += ms;
    tick();
    await Promise.resolve();
  };
  return { run, advance, checks, stopped };
}

describe("startUpdateChecks", () => {
  it("does not check at the very start, but soon after (so starting the office is never slowed)", async () => {
    const { run, advance } = harness();
    await advance(1_000);
    expect(run).not.toHaveBeenCalled();
    await advance(30_000);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("then checks about every six hours, and not in between", async () => {
    const { run, advance } = harness();
    await advance(31_000);
    await advance(5 * HOUR);
    expect(run).toHaveBeenCalledTimes(1);
    await advance(HOUR);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("spreads the next check by the random amount", async () => {
    const { run, advance } = harness({ random: 0.5 });
    await advance(31_000);
    await advance(6 * HOUR);
    expect(run).toHaveBeenCalledTimes(1);
    await advance(0.3 * HOUR);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("checks soon after waking when the computer slept through the time", async () => {
    const { run, advance } = harness();
    await advance(31_000);
    await advance(20 * HOUR);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("never starts a second check while one is still running", async () => {
    let finish: () => void = () => undefined;
    let now = 0;
    let tick: () => void = () => undefined;
    const run = vi.fn(() => new Promise<void>((done) => (finish = done)));
    startUpdateChecks({
      run,
      now: () => now,
      random: () => 0,
      every: (fn) => {
        tick = fn;
        return () => undefined;
      },
    });
    now = 31_000;
    tick();
    now += 20 * HOUR;
    tick();
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await Promise.resolve();
    await Promise.resolve();
    now += 20 * HOUR;
    tick();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("stops when asked", () => {
    const { checks, stopped } = harness();
    checks.stop();
    expect(stopped).toHaveBeenCalled();
  });
});
