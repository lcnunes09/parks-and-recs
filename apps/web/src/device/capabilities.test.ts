import { describe, expect, it, vi } from "vitest";
import { canDraw3D, isNarrow, watchReducedMotion } from "./capabilities.ts";

const canvasWith = (kinds: readonly string[]) => () =>
  ({ getContext: (kind: string) => (kinds.includes(kind) ? {} : null) }) as unknown as HTMLCanvasElement;

describe("canDraw3D", () => {
  it("is true with WebGL 2 or WebGL 1", () => {
    expect(canDraw3D(canvasWith(["webgl2"]))).toBe(true);
    expect(canDraw3D(canvasWith(["webgl"]))).toBe(true);
  });

  it("is false without WebGL, or if asking throws", () => {
    expect(canDraw3D(canvasWith([]))).toBe(false);
    expect(
      canDraw3D(() => {
        throw new Error("blocked");
      }),
    ).toBe(false);
  });
});

describe("watchReducedMotion", () => {
  function fakeQuery(matches: boolean) {
    const target = new EventTarget();
    const query = Object.assign(target, { matches, media: "" }) as unknown as MediaQueryList;
    return {
      query,
      change: (value: boolean) =>
        target.dispatchEvent(Object.assign(new Event("change"), { matches: value })),
    };
  }

  it("reports the setting now and when it changes, until stopped", () => {
    const { query, change } = fakeQuery(true);
    const seen: boolean[] = [];
    const matchMedia = vi.fn(() => query);

    const stop = watchReducedMotion(matchMedia, (reduced) => seen.push(reduced));
    change(false);
    stop();
    change(true);

    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
    expect(seen).toEqual([true, false]);
  });

  it("assumes normal motion when the browser cannot tell", () => {
    const seen: boolean[] = [];

    watchReducedMotion(undefined, (reduced) => seen.push(reduced))();

    expect(seen).toEqual([false]);
  });
});

describe("isNarrow", () => {
  it("is true on a phone-sized screen, and false when the browser cannot tell", () => {
    const media = (matches: boolean) => () => ({ matches }) as MediaQueryList;

    expect(isNarrow(media(true))).toBe(true);
    expect(isNarrow(media(false))).toBe(false);
    expect(isNarrow(undefined)).toBe(false);
  });
});
