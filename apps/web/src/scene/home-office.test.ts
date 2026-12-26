import { placeForSeat, ROOM } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { growthParts } from "../office-model/growth-parts.ts";
import { layoutFor } from "@parks-and-recs/core";
import { AREAS } from "./Building.tsx";

/**
 * The home office never moves (spec: bigger-office, task 4.2). These are the numbers the owner approved; if one
 * changes on purpose, the design check changes with it.
 */
describe("the home office keeps its rooms", () => {
  it("keeps every room's position and size", () => {
    expect(AREAS.map(({ name, x, z, w, d }) => [name, x, z, w, d])).toEqual([
      ["Planning", -9, -4, 7, 6],
      ["Build", -9, 5, 7, 6],
      ["Ship", -0.6, 5.2, 6, 5.2],
      ["Hot desks", -0.6, -2.6, 6, 3.8],
      ["Your office", 9.8, 5.6, 7, 6],
      ["Café", 0, -7.6, 8, 4],
      ["Game corner", 9.8, -7.8, 7.4, 5],
      ["New hires", 9.8, -1.4, 7, 5],
    ]);
    expect(ROOM).toEqual({ width: 28, depth: 22 });
  });

  it("keeps the eight starting desks where they are", () => {
    expect(Array.from({ length: 8 }, (_, seat) => placeForSeat(seat)).map(({ x, z }) => [x, z])).toEqual([
      [-2.3, -2.4],
      [1.1, -2.4],
      [-11, -4],
      [-7, -4],
      [-11, 5],
      [-7, 5],
      [-2.5, 5.2],
      [1.3, 5.2],
    ]);
  });

  it("is not touched by anything that grows: every grown piece stands east or north of it", () => {
    const grown = growthParts(layoutFor(["hires:0", "street:builder", "pod:builder:0", "hires:1"]));
    const west = ROOM.width / 2;
    for (const { parts } of grown.pieces) {
      for (const { at, size } of parts) {
        const eastOfHome = at[0] - size[0] / 2 >= west - 0.1;
        const avenueNorth = at[2] + size[2] / 2 <= -ROOM.depth / 2 + 0.1 && at[0] - size[0] / 2 >= 9.9;
        expect(eastOfHome || avenueNorth).toBe(true);
      }
    }
  });
});
