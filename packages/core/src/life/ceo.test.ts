import { describe, expect, it } from "vitest";
import { furnitureFor, insideAny } from "./obstacles.ts";
import { SPOTS } from "./spots.ts";
import {
  CEO_HOME,
  CEO_VISITS,
  ceoWhere,
  ceoWords,
  START_CEO,
  stepCeo,
  walkCeoTo,
  walkCeoToPlace,
  type CeoLife,
} from "./ceo.ts";

function walkFor(ceo: CeoLife, seconds: number): CeoLife {
  let now = ceo;
  for (let i = 0; i < seconds; i += 1) now = stepCeo(now, 1);
  return now;
}

describe("walking as the CEO", () => {
  it("starts standing in your corner office", () => {
    expect(START_CEO.at).toEqual(CEO_HOME);
    expect(ceoWhere(START_CEO)).toEqual({ place: "desk", walking: false });
  });

  it("arrives at the café when you choose Walk to: Café", () => {
    const walking = walkCeoToPlace(START_CEO, "cafe", 0);
    expect(ceoWhere(walking)).toEqual({ place: "cafe", walking: true });

    const there = walkFor(walking, 60);
    expect(there.at).toEqual(CEO_VISITS.cafe);
    expect(ceoWhere(there)).toEqual({ place: "cafe", walking: false });
  });

  it("walks to a clicked point on the floor, and back to your desk", () => {
    const there = walkFor(walkCeoTo(START_CEO, { x: -5, z: 0 }, 0), 60);
    expect(there.at).toEqual({ x: -5, z: 0 });
    expect(ceoWhere(there)).toEqual({ place: undefined, walking: false });

    expect(walkFor(walkCeoToPlace(there, "desk", 0), 60).at).toEqual(CEO_HOME);
  });

  it("keeps a click far outside the grounds on the grounds", () => {
    const there = walkFor(walkCeoTo(START_CEO, { x: 500, z: -500 }, 0), 300);

    expect(Math.abs(there.at.x)).toBeLessThan(60);
    expect(Math.abs(there.at.z)).toBeLessThan(30);
  });

  it("changes its mind mid-walk: a new click starts from where you are", () => {
    const halfway = walkFor(walkCeoToPlace(START_CEO, "park", 0), 5);
    const turned = walkCeoToPlace(halfway, "desk", 0);

    expect(turned.plan.kind === "walk" && turned.plan.route[0]).toEqual(halfway.at);
  });

  it("says where you are in your card's words", () => {
    expect(ceoWords(START_CEO)).toBe("At your desk");
    expect(ceoWords(walkCeoToPlace(START_CEO, "cafe", 0))).toBe("Walking to the café");
    expect(ceoWords(walkFor(walkCeoToPlace(START_CEO, "park", 0), 120))).toBe("At the lakeside park");
    expect(ceoWords(walkCeoTo(START_CEO, { x: -5, z: 0 }, 0))).toBe("Walking");
    expect(ceoWords(walkFor(walkCeoTo(START_CEO, { x: -5, z: 0 }, 0), 60))).toBe("Out and about");
    expect(ceoWords(walkCeoToPlace(walkFor(walkCeoToPlace(START_CEO, "cafe", 0), 60), "desk", 0))).toBe(
      "Walking to your desk",
    );
  });
});

describe("where you stand on a visit", () => {
  const seats = SPOTS.flatMap((spot) => spot.seats);
  const visits = Object.entries(CEO_VISITS).filter(([place]) => place !== "desk");

  it.each(visits)(
    "at the %s, you stand clear of every seat, so you never sit on someone's lap",
    (_place, at) => {
      for (const seat of seats) expect(Math.hypot(at.x - seat.x, at.z - seat.z)).toBeGreaterThanOrEqual(1.2);
    },
  );

  it("Walk to: Sofa corner ends beside the sofa, not on it", () => {
    const there = walkFor(walkCeoToPlace(START_CEO, "sofa", 0), 60);
    expect(there.at).toEqual(CEO_VISITS.sofa);
  });

  it.each(visits)("at the %s, you stand on open floor, not in the furniture", (_place, at) => {
    expect(insideAny(at, furnitureFor(0), 0.2)).toBe(false);
  });
});

describe("personal space for you", () => {
  it("Pets go around people: you step around a pet in your path, and still arrive", () => {
    const from = { x: -4, z: 3.2 };
    const to = { x: -4, z: 0.2 };
    const pet = { x: -4, z: 1.7 };
    let ceo: CeoLife = { at: from, plan: { kind: "walk", place: undefined, route: [from, to], walked: 0 } };
    let closest = Infinity;
    for (let i = 0; i < 10; i += 1) {
      ceo = stepCeo(ceo, 1, [pet], 0);
      closest = Math.min(closest, Math.hypot(ceo.at.x - pet.x, ceo.at.z - pet.z));
    }

    expect(closest).toBeGreaterThanOrEqual(0.3);
    expect(ceo.at).toEqual(to);
  });
});
