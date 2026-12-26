import { describe, expect, it } from "vitest";
import { placeForSeat } from "../view/places.ts";
import { deskSpot } from "./desk-spot.ts";
import { growBuilt, layoutFor } from "./layout.ts";
import { seatPeople, type SeatPerson } from "./seat-order.ts";

const ROLES = ["builder", "reviewer", "spec-writer", "qa-tester", "codex"];

const people = (hires: number, extras: number): SeatPerson[] => [
  ...Array.from({ length: hires }, (_, i) => ({
    id: `hire-${String(i).padStart(3, "0")}`,
    role: "builder",
    kind: "hire" as const,
    needsYou: false,
    lastActive: i,
  })),
  ...Array.from({ length: extras }, (_, i) => ({
    id: `extra-${String(i).padStart(3, "0")}`,
    role: ROLES[i % ROLES.length] ?? "builder",
    kind: "extra" as const,
    needsYou: i % 7 === 0,
    lastActive: i,
  })),
];

describe("deskSpot", () => {
  const empty = layoutFor([]);

  it("keeps the home desks exactly where the old numbering put them", () => {
    for (let desk = 0; desk < 8; desk += 1) {
      const old = placeForSeat(desk);
      expect(deskSpot(`home:${String(desk)}`, empty)).toEqual({
        area: old.area,
        x: old.x,
        z: old.z,
        facing: old.facing,
      });
    }
  });

  it("finds a hires desk and a pod desk once their place is built", () => {
    const layout = layoutFor(["hires:0", "street:builder", "pod:builder:0"]);
    expect(deskSpot("hires:0:0", layout)).toMatchObject({ area: "hires", x: 16.2, z: -7.5 });
    expect(deskSpot("pod:builder:0:3", layout)).toMatchObject({ area: "pod:builder" });
  });

  it("says nothing for a desk whose place is not built, or an id of another shape", () => {
    expect(deskSpot("hires:0:0", empty)).toBeUndefined();
    expect(deskSpot("pod:builder:0:0", layoutFor(["hires:0"]))).toBeUndefined();
    expect(deskSpot("home:9", empty)).toBeUndefined();
    expect(deskSpot("nonsense", empty)).toBeUndefined();
  });

  it("gives every one of 200 people a desk the built places can show, and no two share one", () => {
    const crowd = people(36, 164);
    const plan = seatPeople(crowd, new Map());
    const layout = layoutFor(growBuilt([], plan.demand));
    const spots = [...plan.seats.values()].map((desk) => deskSpot(desk, layout));
    expect(spots.every((spot) => spot !== undefined)).toBe(true);
    const keys = spots.map((spot) => `${String(spot?.x)},${String(spot?.z)}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
