import { ALERTS_ON } from "@parks-and-recs/core";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useQueueSiren } from "./use-queue-siren.ts";

let now = 1_000_000;
const clock = () => now;

beforeEach(() => {
  vi.useFakeTimers();
  now = 1_000_000;
});
afterEach(() => {
  vi.useRealTimers();
});

const advance = (ms: number) => {
  now += ms;
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

function setup(count: number, settings = ALERTS_ON) {
  const play = vi.fn();
  const hook = renderHook((props: { count: number }) => useQueueSiren({ ...props, settings, clock, play }), {
    initialProps: { count },
  });
  return { play, hook };
}

describe("the siren's glance and chime in the page (spec: office-siren)", () => {
  it("does not glance when nothing waits", () => {
    expect(setup(0).hook.result.current.glancing).toBe(false);
  });

  it("looks for about 20 seconds when asks first wait, then looks away", () => {
    const { hook } = setup(2);
    expect(hook.result.current.glancing).toBe(true);
    advance(25_000);
    expect(hook.result.current.glancing).toBe(false);
  });

  it("glances again at the start of each minute while asks still wait", () => {
    const { hook } = setup(1);
    advance(61_000);
    expect(hook.result.current.glancing).toBe(true);
    advance(10_000);
    expect(hook.result.current.glancing).toBe(false);
  });

  it("stops looking and restarts the count when the last ask is answered", () => {
    const { hook } = setup(1);
    advance(5_000);
    hook.rerender({ count: 0 });
    expect(hook.result.current.glancing).toBe(false);
    hook.rerender({ count: 1 });
    expect(hook.result.current.glancing).toBe(true);
  });

  it("plays no chime by default, even when a new ask arrives", () => {
    const { hook, play } = setup(0);
    hook.rerender({ count: 1 });
    expect(play).not.toHaveBeenCalled();
  });

  it("chimes once on a rise when on, never on the first reading", () => {
    const { hook, play } = setup(3, { ...ALERTS_ON, chime: true });
    expect(play).not.toHaveBeenCalled();
    hook.rerender({ count: 4 });
    expect(play).toHaveBeenCalledTimes(1);
    hook.rerender({ count: 2 });
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("stays quiet while 'Quiet for 1 h' lasts", () => {
    const { hook, play } = setup(0, { ...ALERTS_ON, chime: true, quietUntil: now + 600_000 });
    hook.rerender({ count: 1 });
    expect(play).not.toHaveBeenCalled();
  });
});
