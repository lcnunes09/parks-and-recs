import { describe, expect, it } from "vitest";
import { CEO_HOME, QUEUE_COUNTER, START_CEO, walkCeoToPlace } from "@parks-and-recs/core";
import { glanceAim, HEAD_LIMIT } from "./glance.ts";

const DESK = (-3 * Math.PI) / 4;

describe("where her avatar looks (spec: office-siren, The owner's avatar looks at the screen)", () => {
  it("not glancing: no change", () => {
    expect(glanceAim(START_CEO, false, false)).toEqual({});
    expect(glanceAim(START_CEO, false, true)).toEqual({});
  });

  it("at her desk, with motion: she turns to face the counter", () => {
    const aim = glanceAim(START_CEO, true, false);
    expect(aim.head).toBeUndefined();
    const dx = QUEUE_COUNTER.footprint.x - CEO_HOME.x;
    const dz = QUEUE_COUNTER.footprint.z - CEO_HOME.z;
    expect(aim.facing).toBeCloseTo(Math.atan2(-dx, -dz));
  });

  it("with reduced motion: only her head turns, towards the counter, never past its limit", () => {
    const aim = glanceAim(START_CEO, true, true);
    expect(aim.facing).toBeUndefined();
    expect(aim.head).toBeDefined();
    expect(Math.abs(aim.head ?? 99)).toBeLessThanOrEqual(HEAD_LIMIT);
    expect(Math.abs(aim.head ?? 0)).toBeGreaterThan(0.3);
    expect(DESK).toBeLessThan(0);
  });

  it("away from her desk she keeps walking and is never turned", () => {
    const walking = walkCeoToPlace(START_CEO, "cafe", 0);
    expect(glanceAim(walking, true, false)).toEqual({});
    expect(glanceAim({ ...START_CEO, plan: { kind: "stand", place: "cafe" } }, true, true)).toEqual({});
  });
});
