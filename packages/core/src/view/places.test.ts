import { describe, expect, it } from "vitest";
import { placeForSeat, wingsFor } from "./places.ts";

describe("placeForSeat", () => {
  it("puts the starting desks two per team area", () => {
    expect([0, 1].map((s) => placeForSeat(s).area)).toEqual(["hot-desks", "hot-desks"]);
    expect(placeForSeat(2).area).toBe("planning");
    expect(placeForSeat(5).area).toBe("build");
    expect(placeForSeat(7).area).toBe("ship");
  });

  it("puts desks 8 to 11 in the new-hires area", () => {
    expect([8, 9, 10, 11].map((s) => placeForSeat(s).area)).toEqual(Array(4).fill("new-hires"));
  });

  it("opens wings of eight desks after that", () => {
    expect(placeForSeat(12)).toMatchObject({ area: "wing", wing: 1 });
    expect(placeForSeat(19)).toMatchObject({ area: "wing", wing: 1 });
    expect(placeForSeat(20)).toMatchObject({ area: "wing", wing: 2 });
  });

  it("seats people in each pair facing each other", () => {
    expect(placeForSeat(4).facing).toBe(-placeForSeat(5).facing);
    expect(placeForSeat(12).facing).toBe(-placeForSeat(13).facing);
  });

  it("puts each new wing to the right of the last one", () => {
    expect(placeForSeat(20).x).toBeGreaterThan(placeForSeat(19).x);
    expect(placeForSeat(12).x).toBeGreaterThan(placeForSeat(11).x);
  });

  it("never puts two desks in the same spot", () => {
    const spots = Array.from({ length: 36 }, (_, seat) => placeForSeat(seat)).map((p) => `${p.x},${p.z}`);

    expect(new Set(spots).size).toBe(spots.length);
  });

  it("refuses a seat that is not a desk number", () => {
    expect(() => placeForSeat(-1)).toThrow(/desk/);
    expect(() => placeForSeat(1.5)).toThrow(/desk/);
  });
});

describe("wingsFor", () => {
  it("needs no wing while everyone fits in the main room", () => {
    expect(wingsFor([0, 4, 8, 11])).toBe(0);
    expect(wingsFor([])).toBe(0);
  });

  it("opens one wing per eight extra desks", () => {
    expect(wingsFor([0, 12])).toBe(1);
    expect(wingsFor([19])).toBe(1);
    expect(wingsFor([20])).toBe(2);
  });
});
