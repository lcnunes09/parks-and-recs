import { describe, expect, it } from "vitest";
import { GLIDE_MS, glide } from "./camera.ts";

const from = { x: 0, z: 0 };
const to = { x: 10, z: 20 };

describe("camera glide", () => {
  it("takes 0.6 seconds", () => {
    expect(GLIDE_MS).toBe(600);
  });

  it("starts where the camera was and ends where it is going", () => {
    expect(glide(from, to, 0)).toEqual(from);
    expect(glide(from, to, GLIDE_MS)).toEqual(to);
    expect(glide(from, to, GLIDE_MS * 3)).toEqual(to);
  });

  it("eases out: more than half way at half time, and always between the two", () => {
    const half = glide(from, to, GLIDE_MS / 2);
    expect(half.x).toBeGreaterThan(5);
    expect(half.x).toBeLessThan(10);
    expect(half.z).toBeCloseTo(half.x * 2);
  });

  it("jumps straight there with reduced motion", () => {
    expect(glide(from, to, 0, { snap: true })).toEqual(to);
  });
});
