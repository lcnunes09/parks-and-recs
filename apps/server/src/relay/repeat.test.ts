import { afterEach, describe, expect, it, vi } from "vitest";
import { repeat } from "./repeat.ts";

afterEach(() => {
  vi.useRealTimers();
});

describe("repeat", () => {
  it("runs the step, then again after the wait it asked for", async () => {
    vi.useFakeTimers();
    const step = vi.fn(() => Promise.resolve(1_000));
    const loop = repeat(step);
    await vi.advanceTimersByTimeAsync(0);
    expect(step).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(step).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(step).toHaveBeenCalledTimes(2);
    loop.stop();
  });

  it("stops for good", async () => {
    vi.useFakeTimers();
    const step = vi.fn(() => Promise.resolve(1_000));
    const loop = repeat(step);
    await vi.advanceTimersByTimeAsync(0);
    loop.stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(step).toHaveBeenCalledTimes(1);
  });

  describe("nudge (cloud-status-in-real-time)", () => {
    it("brings a long wait forward", async () => {
      vi.useFakeTimers();
      const step = vi.fn(() => Promise.resolve(300_000));
      const loop = repeat(step);
      await vi.advanceTimersByTimeAsync(0);
      loop.nudge(250);
      await vi.advanceTimersByTimeAsync(249);
      expect(step).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(step).toHaveBeenCalledTimes(2);
      loop.stop();
    });

    it("gathers a burst: many nudges make one run, at the first nudge's time", async () => {
      vi.useFakeTimers();
      const step = vi.fn(() => Promise.resolve(300_000));
      const loop = repeat(step);
      await vi.advanceTimersByTimeAsync(0);
      loop.nudge(250);
      await vi.advanceTimersByTimeAsync(100);
      loop.nudge(250);
      loop.nudge(250);
      await vi.advanceTimersByTimeAsync(150);
      expect(step).toHaveBeenCalledTimes(2);
      loop.stop();
    });

    it("never pushes a nearer run further away", async () => {
      vi.useFakeTimers();
      const step = vi.fn(() => Promise.resolve(1_000));
      const loop = repeat(step);
      await vi.advanceTimersByTimeAsync(0);
      loop.nudge(5_000);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(step).toHaveBeenCalledTimes(2);
      loop.stop();
    });

    it("a nudge while the step is running means one more run straight after it, not a second at the same time", async () => {
      vi.useFakeTimers();
      let release: (wait: number) => void = () => undefined;
      const step = vi.fn(() => new Promise<number>((resolve) => (release = resolve)));
      const loop = repeat(step);
      await vi.advanceTimersByTimeAsync(0);
      loop.nudge(250);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(step).toHaveBeenCalledTimes(1);
      release(300_000);
      await vi.advanceTimersByTimeAsync(250);
      expect(step).toHaveBeenCalledTimes(2);
      loop.stop();
    });

    it("does nothing once stopped", async () => {
      vi.useFakeTimers();
      const step = vi.fn(() => Promise.resolve(300_000));
      const loop = repeat(step);
      await vi.advanceTimersByTimeAsync(0);
      loop.stop();
      loop.nudge(0);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(step).toHaveBeenCalledTimes(1);
    });
  });
});
