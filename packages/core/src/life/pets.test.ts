import { describe, expect, it } from "vitest";
import { placeForSeat } from "../view/places.ts";
import { seededRandom } from "../view/random.ts";
import { DOOR, type Point } from "./paths.ts";
import { PET_SPOTS, startPets, stepPets, tellSpot, type PetLife } from "./pets.ts";

const away = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const DESKS = Array.from({ length: 12 }, (_, seat) => placeForSeat(seat));
const STILL = { at: { x: 9.2, z: 7.2 }, startedWalk: false };

function run(pets: readonly PetLife[], seconds: number, random: () => number, calm = false) {
  let now = pets;
  for (let i = 0; i < seconds; i += 1) now = stepPets(now, STILL, 1, random, 0, calm);
  return now;
}

describe("pets", () => {
  it("Pets in the office: Pixel the dog and Mochi the cat, with their names", () => {
    expect(startPets().map((pet) => [pet.name, pet.kind])).toEqual([
      ["Pixel", "dog"],
      ["Mochi", "cat"],
    ]);
  });

  it("only naps on spots that are clear of every desk and the front door", () => {
    for (const spot of PET_SPOTS) {
      expect(away(spot, DOOR)).toBeGreaterThan(1.5);
      for (const desk of DESKS) expect(away(spot, desk)).toBeGreaterThan(1.5);
    }
  });

  it("wanders between spots and naps, never on a desk or the door", () => {
    const random = seededRandom(3);
    let pets = startPets();
    const napSpots = new Set<string>();
    for (let i = 0; i < 60 * 60; i += 1) {
      pets = stepPets(pets, STILL, 1, random, 0, false);
      for (const pet of pets) {
        if (pet.plan.kind === "nap") {
          napSpots.add(`${String(pet.at.x)},${String(pet.at.z)}`);
          expect(away(pet.at, DOOR)).toBeGreaterThan(1.5);
        }
      }
    }
    expect(napSpots.size).toBeGreaterThan(2);
  });

  it("A pet follows you: over several walks a pet sometimes follows, but not every time", () => {
    const random = seededRandom(4);
    let pets = startPets();
    let follows = 0;
    for (let walk = 0; walk < 20; walk += 1) {
      const startedWalk = { at: { x: walk % 2 === 0 ? -8 : 8, z: 0 }, startedWalk: true };
      pets = stepPets(pets, startedWalk, 1, random, 0, false);
      if (pets.some((pet) => pet.plan.kind === "follow")) follows += 1;
      pets = run(pets, 60, random);
    }

    expect(follows).toBeGreaterThan(0);
    expect(follows).toBeLessThan(20);
  });

  it("a following pet trots after you and keeps a little distance", () => {
    const random = seededRandom(1);
    const you = { at: { x: -8, z: 0 }, startedWalk: false };
    const first = startPets().at(0);
    if (!first) throw new Error("no pets");
    let pets: readonly PetLife[] = [{ ...first, plan: { kind: "follow", left: 30 } }];
    for (let i = 0; i < 20; i += 1) pets = stepPets(pets, you, 1, random, 0, false);
    const pet = pets.at(0);

    expect(pet && away(pet.at, you.at)).toBeLessThan(2);
    expect(pet && away(pet.at, you.at)).toBeGreaterThan(0.5);
  });

  it("stays asleep with reduced motion, and does not follow you", () => {
    const random = seededRandom(2);
    const start = startPets();
    let pets = stepPets(start, { at: { x: -8, z: 0 }, startedWalk: true }, 1, random, 0, true);
    pets = run(pets, 600, random, true);

    expect(pets.map((pet) => pet.plan.kind)).toEqual(["nap", "nap"]);
    expect(pets.map((pet) => pet.at)).toEqual(start.map((pet) => pet.at));
  });

  it("a pet that is walking or following when reduced motion turns on settles down to nap at once", () => {
    const [pixel, mochi] = startPets();
    if (!pixel || !mochi) throw new Error("no pets");
    const to = PET_SPOTS.at(3) ?? DOOR;
    const pets: readonly PetLife[] = [
      { ...pixel, plan: { kind: "walk", route: [pixel.at, to], walked: 1 } },
      { ...mochi, at: { x: 0.2, z: -5.1 }, plan: { kind: "follow", left: 10 } },
    ];
    const calm = stepPets(pets, STILL, 1, seededRandom(1), 0, true);

    expect(calm.map((pet) => pet.plan.kind)).toEqual(["nap", "nap"]);
    expect(calm.map((pet) => pet.at)).toEqual([to, PET_SPOTS.at(2)]);
  });
});

describe("personal space for pets", () => {
  it("Pets go around people: a walking pet steps around you, and still gets to its spot", () => {
    const from = { x: -4, z: 3.2 };
    const to = { x: -4, z: 0.2 };
    const you = { x: -4, z: 1.7 };
    let pets: readonly PetLife[] = startPets().map((pet, i) =>
      i === 0 ? { ...pet, at: from, plan: { kind: "walk", route: [from, to], walked: 0 } } : pet,
    );
    let closest = Infinity;
    for (let i = 0; i < 10 && pets[0]?.plan.kind === "walk"; i += 1) {
      pets = stepPets(pets, { at: you, startedWalk: false }, 1, seededRandom(1), 0, false, [you]);
      const at = pets[0]?.at ?? from;
      closest = Math.min(closest, away(at, you));
    }

    expect(closest).toBeGreaterThanOrEqual(0.3);
    expect(pets[0]?.at).toEqual(to);
  });
});

describe("Pixel comes to tell you (spec: needs-you-alert)", () => {
  const reviewerDesk = tellSpot(placeForSeat(6));
  const builderDesk = tellSpot(placeForSeat(4));
  const live = (pets: readonly PetLife[], seconds: number, waiting: readonly Point[], you = STILL) => {
    const random = seededRandom(7);
    let now = pets;
    for (let i = 0; i < seconds; i += 1) now = stepPets(now, you, 1, random, 0, false, [], waiting);
    return now;
  };
  const pixel = (pets: readonly PetLife[]) => pets.find((pet) => pet.id === "pixel");
  const mochi = (pets: readonly PetLife[]) => pets.find((pet) => pet.id === "mochi");

  it("Pixel runs over: sits beside the waiting desk, and Mochi keeps doing what she was doing", () => {
    const pets = live(startPets(), 60, [reviewerDesk]);
    expect(pixel(pets)?.at).toEqual(reviewerDesk);
    expect(pixel(pets)?.plan.kind).toBe("tell");
    expect(mochi(pets)?.plan.kind).not.toBe("tell");
    expect(mochi(pets)).toEqual(live(startPets(), 60, [])[1]);
  });

  it("trots there instead of jumping", () => {
    const start = pixel(startPets())?.at ?? DOOR;
    const after = pixel(live(startPets(), 1, [reviewerDesk]))?.at ?? DOOR;
    expect(away(start, after)).toBeGreaterThan(0);
    expect(away(start, after)).toBeLessThanOrEqual(2.3);
  });

  it("The longest wait first: goes to the first desk in the list", () => {
    expect(pixel(live(startPets(), 60, [builderDesk, reviewerDesk]))?.at).toEqual(builderDesk);
  });

  it("moves on to the next waiting desk when the first is answered", () => {
    const atBuilder = live(startPets(), 60, [builderDesk, reviewerDesk]);
    expect(pixel(live(atBuilder, 60, [reviewerDesk]))?.at).toEqual(reviewerDesk);
  });

  it("Back to his naps when nobody waits", () => {
    const atDesk = live(startPets(), 60, [reviewerDesk]);
    const later = live(atDesk, 60, []);
    expect(pixel(later)?.plan.kind).toBe("nap");
    expect(PET_SPOTS).toContainEqual(pixel(later)?.at);
  });

  it("Waiting beats following: Pixel leaves you for the waiting desk", () => {
    const walking = { at: { x: -6, z: 9 }, startedWalk: true };
    const always = () => 0;
    let pets = startPets();
    for (let i = 0; i < 60; i += 1) pets = stepPets(pets, walking, 1, always, 0, false, [], [reviewerDesk]);
    expect(pixel(pets)?.at).toEqual(reviewerDesk);
  });

  it("sits clear of every chair, every desk and the front door, whichever desk waits", () => {
    const seats = Array.from({ length: 12 + 16 }, (_, seat) => placeForSeat(seat));
    for (const seat of seats) {
      const spot = tellSpot(seat);
      expect(away(spot, DOOR)).toBeGreaterThan(1);
      for (const other of seats) expect(away(spot, other)).toBeGreaterThanOrEqual(1);
    }
  });
});
