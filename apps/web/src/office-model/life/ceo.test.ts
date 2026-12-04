import { describe, expect, it } from "vitest";
import {
  CEO_HOME,
  CEO_VISITS,
  ceoWhere,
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
});
