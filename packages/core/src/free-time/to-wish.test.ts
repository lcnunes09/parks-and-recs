import { describe, expect, it } from "vitest";
import { FREE_TIME } from "./config.ts";
import type { WishPlan } from "./resolve.ts";
import { wishFromPlan } from "./to-wish.ts";

const base = { label: "Stretch my legs", category: "walk", treatment: "as_written", isNew: true } as const;

describe("wishFromPlan", () => {
  it("a place the office has is just that place", () => {
    const plan: WishPlan = { ...base, category: "rest", kind: "spot", spot: "sofa", pose: "sit" };
    expect(wishFromPlan(plan)).toEqual({ kind: "spot", spot: "sofa" });
  });

  it("a floor activity keeps its point and its words for the bubble", () => {
    const plan: WishPlan = {
      ...base,
      category: "other",
      kind: "floor",
      at: { x: 3.5, z: 2 },
      pose: "stand",
      bubble: "Stretch my legs",
    };
    expect(wishFromPlan(plan)).toEqual({ kind: "floor", at: { x: 3.5, z: 2 }, bubble: "Stretch my legs" });
  });

  it("a teammate plan shows the words as written, cut to the bubble's length", () => {
    const label = "x".repeat(FREE_TIME.bubbleChars + 20);
    const plan: WishPlan = {
      ...base,
      category: "chat",
      label,
      kind: "teammate",
      teammate: "iris",
      pose: "stand",
    };
    const wish = wishFromPlan(plan);
    expect(wish).toMatchObject({ kind: "teammate", teammate: "iris" });
    expect(wish?.kind === "teammate" && wish.bubble.length).toBe(FREE_TIME.bubbleChars);
  });

  it("a wish the office could not show (no free place) is not offered", () => {
    const plan: WishPlan = {
      ...base,
      category: "other",
      kind: "floor",
      at: { x: 0, z: 2 },
      pose: "stand",
      bubble: "x",
      treatment: "not_shown",
    };
    expect(wishFromPlan(plan)).toBeUndefined();
  });
});
