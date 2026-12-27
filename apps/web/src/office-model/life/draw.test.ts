import { describe, expect, it } from "vitest";
import { LIFE_POSES, POSES } from "../poses.ts";
import { FULL } from "@parks-and-recs/core";
import { START_CEO, walkCeoToPlace } from "@parks-and-recs/core";
import { ceoDrawn, drawnAgent, facingAlong, foodBubble } from "./draw.ts";
import type { AgentLife, Plan } from "@parks-and-recs/core";

const life = (plan: Plan): AgentLife => ({ id: "a", needs: FULL, at: { x: 0, z: 0 }, plan });
const DESK_FACING = -Math.PI / 2;

describe("drawnAgent", () => {
  it("draws an agent at its desk with its status pose, as before office life", () => {
    expect(drawnAgent("calling_tool", life({ kind: "desk", rest: undefined }), DESK_FACING)).toEqual({
      pose: POSES.calling_tool,
      facing: DESK_FACING,
      atDesk: true,
    });
    expect(drawnAgent("thinking", undefined, DESK_FACING).pose).toBe(POSES.thinking);
  });

  it("stands, in the plain standing pose, while doing something of its own", () => {
    expect(drawnAgent("idle", life({ kind: "doing", left: 60, bubble: "Stretching" }), DESK_FACING)).toEqual({
      pose: LIFE_POSES.standing,
      facing: undefined,
      atDesk: false,
    });
  });

  it("leaves the chair empty while off shift", () => {
    expect(drawnAgent("clocked_out", life({ kind: "away" }), DESK_FACING)).toMatchObject({
      pose: { present: false },
      atDesk: true,
    });
  });

  it("walks with the walking pose, turned the way it goes", () => {
    const walking = drawnAgent(
      "idle",
      life({ kind: "walk", target: { place: "desk" }, route: [], walked: 0 }),
      0,
    );

    expect(walking).toEqual({ pose: LIFE_POSES.walking, facing: undefined, atDesk: false });
  });

  it("sits at the café and the sofa, facing the way the seat faces", () => {
    const cafe = drawnAgent(
      "idle",
      life({ kind: "spot", spot: "cafe", seat: 0, left: 9, playing: false }),
      0,
    );

    expect(cafe.pose).toBe(LIFE_POSES.sitting);
    expect(cafe.facing).toBe(-Math.PI / 2);
    expect(cafe.atDesk).toBe(false);
  });

  it("plays ping-pong only with a partner, and stands waiting without one", () => {
    const spot = { kind: "spot", spot: "games", seat: 1, left: 9 } as const;

    expect(drawnAgent("idle", life({ ...spot, playing: true }), 0).pose).toBe(LIFE_POSES.playing);
    expect(drawnAgent("idle", life({ ...spot, playing: false }), 0).pose).toBe(LIFE_POSES.standing);
  });
});

describe("ceoDrawn", () => {
  it("sits at your desk at home, and walks elsewhere", () => {
    expect(ceoDrawn(START_CEO)).toEqual({ pose: POSES.done, facing: (-3 * Math.PI) / 4 });
    expect(ceoDrawn(walkCeoToPlace(START_CEO, "cafe", 0))).toEqual({
      pose: LIFE_POSES.walking,
      facing: undefined,
    });
  });

  it("stands where you stopped, still facing the way you walked", () => {
    const stopped = { ...START_CEO, plan: { kind: "stand", place: "cafe" } } as const;

    expect(ceoDrawn(stopped)).toEqual({ pose: LIFE_POSES.standing, facing: undefined });
  });
});

describe("facingAlong", () => {
  it("turns a character to face where it is going", () => {
    // A turn of θ points the face along (−sin θ, −cos θ).
    const face = (to: { x: number; z: number }) => {
      const turn = facingAlong({ x: 0, z: 0 }, to) ?? NaN;
      return { x: -Math.sin(turn), z: -Math.cos(turn) };
    };
    expect(face({ x: 1, z: 0 }).x).toBeCloseTo(1);
    expect(face({ x: 0, z: 1 }).z).toBeCloseTo(1);
    expect(face({ x: -2, z: -2 }).x).toBeCloseTo(-Math.SQRT1_2);
  });

  it("keeps the old turn for a tiny step", () => {
    expect(facingAlong({ x: 0, z: 0 }, { x: 0.0001, z: 0 })).toBeUndefined();
  });
});

describe("foodBubble", () => {
  const lunch: Plan = { kind: "spot", spot: "lunch", seat: 0, left: 600, playing: false };

  it("Eating lunch: says what an agent at the lunch table is eating, with a picture", () => {
    expect(foodBubble({ ...life(lunch), food: "sandwich" })).toBe("🥪 Sandwich");
    expect(foodBubble({ ...life(lunch), food: "ramen" })).toBe("🍜 Ramen");
    expect(foodBubble({ ...life(lunch), food: "sushi" })).toBe("🍣 Sushi");
  });

  it("shows nothing for an agent that is not eating", () => {
    expect(foodBubble(life({ kind: "desk", rest: undefined }))).toBeUndefined();
    expect(foodBubble(undefined)).toBeUndefined();
  });
});
