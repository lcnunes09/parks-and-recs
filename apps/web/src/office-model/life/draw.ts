import type { WorkState } from "@parks-and-recs/core";
import { LIFE_POSES, POSES, type Pose } from "../poses.ts";
import type { CeoLife } from "@parks-and-recs/core";
import type { Point } from "@parks-and-recs/core";
import { spotById } from "@parks-and-recs/core";
import type { AgentLife, Food } from "@parks-and-recs/core";

/**
 * How to draw someone right now: which pose, and which way to face. `facing` undefined means "the way you are
 * walking", which only the 3D layer knows frame by frame. Pure, so the choice is unit-tested and the scene
 * stays a thin drawing layer.
 */
export interface Drawn {
  readonly pose: Pose;
  readonly facing: number | undefined;
}

export interface DrawnAgent extends Drawn {
  /** At the desk, so the status pose and desk offsets apply. */
  readonly atDesk: boolean;
}

/** An agent: its status pose at the desk (or an empty chair when away), a life pose anywhere else. */
export function drawnAgent(state: WorkState, life: AgentLife | undefined, deskFacing: number): DrawnAgent {
  const plan = life?.plan;
  if (plan === undefined || plan.kind === "desk") {
    // eslint-disable-next-line security/detect-object-injection -- state is a typed WorkState, a fixed list
    return { pose: POSES[state], facing: deskFacing, atDesk: true };
  }
  if (plan.kind === "away") return { pose: POSES.clocked_out, facing: deskFacing, atDesk: true };
  if (plan.kind === "walk") return { pose: LIFE_POSES.walking, facing: undefined, atDesk: false };
  // Doing something of its own: the plain standing pose, its words come over its head as a bubble.
  if (plan.kind === "doing") return { pose: LIFE_POSES.standing, facing: undefined, atDesk: false };
  const spot = spotById(plan.spot);
  const facing = spot.seats.at(plan.seat)?.facing;
  if (spot.pose === "sit") return { pose: LIFE_POSES.sitting, facing, atDesk: false };
  if (spot.pose === "play" && plan.playing) return { pose: LIFE_POSES.playing, facing, atDesk: false };
  return { pose: LIFE_POSES.standing, facing, atDesk: false };
}

/** You: seated at your desk at home (as the room always drew you), walking or standing elsewhere. */
export function ceoDrawn(ceo: CeoLife): Drawn {
  if (ceo.plan.kind === "walk") return { pose: LIFE_POSES.walking, facing: undefined };
  if (ceo.plan.place === "desk") return { pose: POSES.done, facing: (-3 * Math.PI) / 4 };
  return { pose: LIFE_POSES.standing, facing: undefined };
}

/** The turn that faces from `from` towards `to` (face direction is (−sin θ, −cos θ)); undefined for a tiny step. */
export function facingAlong(from: Point, to: Point): number | undefined {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.hypot(dx, dz) < 0.001) return undefined;
  return Math.atan2(-dx, -dz);
}

/** Each food as a picture and a word, so the bubble never relies on the emoji alone. */
const FOOD_WORDS: ReadonlyMap<Food, string> = new Map([
  ["sandwich", "🥪 Sandwich"],
  ["ramen", "🍜 Ramen"],
  ["sushi", "🍣 Sushi"],
]);

/** The bubble over an agent eating at the lunch table, or nothing when it is not eating. */
export function foodBubble(life: AgentLife | undefined): string | undefined {
  return life?.food === undefined ? undefined : FOOD_WORDS.get(life.food);
}
