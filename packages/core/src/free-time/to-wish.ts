import type { Wish } from "../life/step.ts";
import { FREE_TIME } from "./config.ts";
import type { WishPlan } from "./resolve.ts";

/**
 * What office life is offered from a plan: the place, the floor point or the teammate, and the words for the
 * bubble where there is no place of its own. Undefined for a plan the office could not show (nowhere free), which
 * leaves the break to the dice.
 */
export function wishFromPlan(plan: WishPlan): Wish | undefined {
  if (plan.treatment === "not_shown") return undefined;
  if (plan.kind === "spot") return { kind: "spot", spot: plan.spot };
  if (plan.kind === "floor") return { kind: "floor", at: plan.at, bubble: plan.bubble };
  return { kind: "teammate", teammate: plan.teammate, bubble: plan.label.slice(0, FREE_TIME.bubbleChars) };
}
