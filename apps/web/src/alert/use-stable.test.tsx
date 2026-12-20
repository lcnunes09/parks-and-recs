import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useStable } from "./use-stable.ts";

describe("useStable (the wall screen is not redrawn for unrelated changes)", () => {
  it("keeps the same object while the content is equal", () => {
    const { result, rerender } = renderHook(({ v }: { v: { n: number[] } }) => useStable(v), {
      initialProps: { v: { n: [1, 2] } },
    });
    const first = result.current;
    rerender({ v: { n: [1, 2] } });
    expect(result.current).toBe(first);
  });

  it("gives the new object once the content changes", () => {
    const { result, rerender } = renderHook(({ v }: { v: { n: number[] } }) => useStable(v), {
      initialProps: { v: { n: [1, 2] } },
    });
    const first = result.current;
    rerender({ v: { n: [1, 3] } });
    expect(result.current).not.toBe(first);
    expect(result.current).toEqual({ n: [1, 3] });
  });
});
