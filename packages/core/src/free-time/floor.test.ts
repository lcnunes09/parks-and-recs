import { describe, expect, it } from "vitest";
import { furnitureFor, insideAny } from "../life/obstacles.ts";
import { FLOOR_POINTS, FLOOR_ROOM } from "./floor.ts";

describe("floor points", () => {
  it("none is inside furniture, in an office with wings or without", () => {
    for (const wings of [0, 2]) {
      const pieces = furnitureFor(wings);
      for (const point of FLOOR_POINTS)
        expect(insideAny(point, pieces, 0.5), `${String(point.x)},${String(point.z)}`).toBe(false);
    }
  });

  it("are far enough apart for two people to stand in", () => {
    for (const [i, a] of FLOOR_POINTS.entries()) {
      for (const b of FLOOR_POINTS.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(FLOOR_ROOM);
    }
  });
});
