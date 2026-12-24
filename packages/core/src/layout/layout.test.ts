import { describe, expect, it } from "vitest";
import { seededRandom } from "../view/random.ts";
import {
  BLOCK_SIZE,
  POD_SIZE,
  growBuilt,
  mergeBuilt,
  layoutFor,
  placeIdOf,
  type Demand,
  type BuiltPlace,
} from "./layout.ts";

const place = (placeList: readonly BuiltPlace[], id: string): BuiltPlace => {
  const found = placeList.find((candidate) => candidate.id === id);
  if (found === undefined) throw new Error(`no place ${id}`);
  return found;
};

describe("shapes", () => {
  it("a block holds 12 desks in rows of four, a pod holds 4", () => {
    expect(BLOCK_SIZE).toBe(12);
    expect(POD_SIZE).toBe(4);
  });
});

describe("growBuilt: places are built when first needed", () => {
  it("builds nothing for an office with no hires and no extras past their hot desks", () => {
    expect(growBuilt([], { hires: 0, podDesks: new Map() })).toEqual([]);
  });

  it("builds hires block 0 for the first hire and block 1 for the 13th", () => {
    expect(growBuilt([], { hires: 1, podDesks: new Map() })).toEqual(["hires:0"]);
    expect(growBuilt([], { hires: 12, podDesks: new Map() })).toEqual(["hires:0"]);
    expect(growBuilt([], { hires: 13, podDesks: new Map() })).toEqual(["hires:0", "hires:1"]);
  });

  it("builds a street and one pod for a role's first extra that needs a pod", () => {
    const demand: Demand = { hires: 0, podDesks: new Map([["builder", 1]]) };
    expect(growBuilt([], demand)).toEqual(["street:builder", "pod:builder:0"]);
  });

  it("builds a second pod for the fifth extra, and nine extras sit in three pods", () => {
    expect(growBuilt([], { hires: 0, podDesks: new Map([["builder", 5]]) })).toEqual([
      "street:builder",
      "pod:builder:0",
      "pod:builder:1",
    ]);
    expect(growBuilt([], { hires: 0, podDesks: new Map([["builder", 9]]) })).toEqual([
      "street:builder",
      "pod:builder:0",
      "pod:builder:1",
      "pod:builder:2",
    ]);
  });

  it("orders streets by when each role was first needed and never reorders them", () => {
    const first = growBuilt([], { hires: 0, podDesks: new Map([["builder", 1]]) });
    const second = growBuilt(first, {
      hires: 0,
      podDesks: new Map([
        ["reviewer", 1],
        ["builder", 1],
      ]),
    });
    expect(second.filter((id) => id.startsWith("street:"))).toEqual(["street:builder", "street:reviewer"]);
  });

  it("keeps what is built once everyone leaves", () => {
    const built = growBuilt([], { hires: 13, podDesks: new Map([["builder", 5]]) });
    expect(growBuilt(built, { hires: 0, podDesks: new Map() })).toEqual(built);
  });

  it("two roles needed at the same time are ordered by name so every computer agrees", () => {
    const demand: Demand = {
      hires: 0,
      podDesks: new Map([
        ["reviewer", 1],
        ["builder", 1],
      ]),
    };
    expect(growBuilt([], demand).filter((id) => id.startsWith("street:"))).toEqual([
      "street:builder",
      "street:reviewer",
    ]);
  });
});

describe("layoutFor: where each built place stands", () => {
  it("gives hires block n its rectangle and twelve desks in three rows of four, facing north", () => {
    const { places } = layoutFor(["hires:0", "hires:1"]);
    const block0 = place(places, "hires:0");
    expect(block0.rect).toEqual({ x0: 14, x1: 28, z0: -11, z1: 11 });
    expect(place(places, "hires:1").rect).toEqual({ x0: 28, x1: 42, z0: -11, z1: 11 });
    expect(block0.seats).toHaveLength(12);
    expect(block0.seats[0]).toMatchObject({ id: "hires:0:0", x: 16.2, z: -7.5 });
    expect(block0.seats[3]).toMatchObject({ id: "hires:0:3", x: 25.8, z: -7.5 });
    expect(block0.seats[4]).toMatchObject({ id: "hires:0:4", x: 16.2, z: -3 });
    expect(block0.seats[11]).toMatchObject({ id: "hires:0:11", x: 25.8, z: 1.5 });
    expect(new Set(block0.seats.map((seat) => seat.facing))).toEqual(new Set([Math.PI]));
  });

  it("puts street k north of the garden walk, 11 deep, one after another", () => {
    const { places } = layoutFor(["street:builder", "street:reviewer"]);
    expect(place(places, "street:builder").rect).toEqual({ x0: 10, x1: 14, z0: -25, z1: -14 });
    expect(place(places, "street:reviewer").rect).toEqual({ x0: 10, x1: 14, z0: -36, z1: -25 });
  });

  it("puts pod j of a street 7 wide, with its four desks around the centre", () => {
    const { places } = layoutFor(["street:builder", "pod:builder:0", "pod:builder:1"]);
    const pod0 = place(places, "pod:builder:0");
    expect(pod0.rect).toEqual({ x0: 14, x1: 21, z0: -25, z1: -14 });
    const centre = { x: 17.5, z: -19.5 };
    const cents = (value: number): number => Math.round(value * 1000) / 1000;
    expect(pod0.seats.map((seat) => [cents(seat.x - centre.x), cents(seat.z - centre.z)])).toEqual([
      [-1.7, -0.9],
      [1.7, -0.9],
      [-1.7, 2.3],
      [1.7, 2.3],
    ]);
    expect(pod0.seats.map((seat) => seat.id)).toEqual([
      "pod:builder:0:0",
      "pod:builder:0:1",
      "pod:builder:0:2",
      "pod:builder:0:3",
    ]);
    expect(place(places, "pod:builder:1").rect.x0).toBe(21);
  });

  it("two pods are exactly one hires block wide, so the hall and the streets line up", () => {
    const { places } = layoutFor(["hires:0", "street:builder", "pod:builder:0", "pod:builder:1"]);
    const pods = [place(places, "pod:builder:0").rect, place(places, "pod:builder:1").rect];
    expect([pods[0]?.x0, pods[1]?.x1]).toEqual([
      place(places, "hires:0").rect.x0,
      place(places, "hires:0").rect.x1,
    ]);
  });

  it("each place owns its floor and north and east walls; only the first of a row (block 0, a street's entrance) owns a door", () => {
    const { places } = layoutFor(["hires:0", "hires:1", "street:builder", "pod:builder:0", "pod:builder:1"]);
    for (const built of places) expect(built.owns).toMatchObject({ floor: true, north: true, east: true });
    expect(place(places, "hires:0").owns.door).toBe(true);
    expect(place(places, "hires:1").owns.door).toBe(false);
    expect(place(places, "street:builder").owns.door).toBe(true);
    expect(place(places, "pod:builder:0").owns.door).toBe(false);
    expect(place(places, "pod:builder:1").owns.door).toBe(false);
  });

  it("ignores ids it does not know, so an old note never breaks the office", () => {
    expect(
      layoutFor(["hires:0", "wing:3", "street:", "pod:builder"]).places.map((built) => built.id),
    ).toEqual(["hires:0"]);
  });

  it("lists the streets in their built order", () => {
    expect(layoutFor(["street:reviewer", "street:builder"]).streets).toEqual(["reviewer", "builder"]);
  });

  it("names the place of a seat id", () => {
    expect(placeIdOf("pod:builder:2:3")).toBe("pod:builder:2");
    expect(placeIdOf("hires:1:11")).toBe("hires:1");
    expect(placeIdOf("nonsense")).toBeUndefined();
  });
});

describe("growth only adds (property test)", () => {
  const ROLES = [
    "builder",
    "reviewer",
    "qa-tester",
    "spec-writer",
    "ux-designer",
    "generalist",
    "codex",
    "release-keeper",
  ];

  it("adding one person never changes any place that already exists, over many random growth paths", () => {
    const random = seededRandom(20261224);
    for (let run = 0; run < 40; run += 1) {
      let built: readonly string[] = [];
      let hires = 0;
      const podDesks = new Map<string, number>();
      for (let step = 0; step < 40; step += 1) {
        const before = layoutFor(built);
        if (random() < 0.4) hires += 1;
        else {
          const role = ROLES[Math.floor(random() * ROLES.length)] ?? "builder";
          podDesks.set(role, (podDesks.get(role) ?? 0) + 1);
        }
        built = growBuilt(built, { hires, podDesks: new Map(podDesks) });
        const after = layoutFor(built);
        for (const old of before.places) expect(place(after.places, old.id)).toEqual(old);
        expect(after.streets.slice(0, before.streets.length)).toEqual(before.streets);
        // Everyone has a seat: the built desks cover everyone who needs one.
        const seats = after.places.flatMap((built2) => built2.seats).length;
        const needed = hires + [...podDesks.values()].reduce((sum, count) => sum + count, 0);
        expect(seats).toBeGreaterThanOrEqual(needed);
      }
    }
  }, 20_000);

  it("an office of 200 people builds 3 hires blocks, 8 streets and 41 pods without anyone left out", () => {
    const podDesks = new Map(ROLES.map((role, index) => [role, index === 0 ? 4 * 6 : 4 * 5]));
    const hires = 3 * BLOCK_SIZE - 5;
    const built = growBuilt([], { hires, podDesks });
    const { places, streets } = layoutFor(built);
    expect(places.filter((p) => p.id.startsWith("hires:"))).toHaveLength(3);
    expect(streets).toHaveLength(8);
    expect(places.filter((p) => p.id.startsWith("pod:"))).toHaveLength(6 + 7 * 5);
    const seatIds = places.flatMap((p) => p.seats.map((seat) => seat.id));
    expect(new Set(seatIds).size).toBe(seatIds.length);
  });
});

describe("mergeBuilt: two computers converge on one order", () => {
  it("keeps the earlier stamp of a place and orders by stamp", () => {
    const here = [
      { id: "street:builder", stamp: 10 },
      { id: "street:reviewer", stamp: 30 },
    ];
    const there = [
      { id: "street:reviewer", stamp: 20 },
      { id: "street:builder", stamp: 40 },
    ];
    expect(mergeBuilt(here, there)).toEqual([
      { id: "street:builder", stamp: 10 },
      { id: "street:reviewer", stamp: 20 },
    ]);
    expect(mergeBuilt(there, here)).toEqual(mergeBuilt(here, there));
  });

  it("gives the same order after a reload (merging a list with itself changes nothing)", () => {
    const list = [
      { id: "hires:0", stamp: 5 },
      { id: "street:codex", stamp: 6 },
    ];
    expect(mergeBuilt(list, list)).toEqual(list);
  });
});
