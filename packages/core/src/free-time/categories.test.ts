import { describe, expect, it } from "vitest";
import { CATEGORY_ROWS, categoryOf } from "./categories.ts";
import { SPOTS } from "../life/spots.ts";

describe("categoryOf", () => {
  it.each([
    ["I want a coffee", "drink"],
    ["Time for lunch", "meal"],
    ["I want to nap on the sofa", "rest"],
    ["Let's play ping-pong", "play"],
    ["I want a walk by the lake", "walk"],
    ["I want to stretch a little", "walk"],
    ["I want to chat with Leo", "chat"],
    ["I want to knit a scarf", "other"],
  ])("%s is %s", (text, category) => {
    expect(categoryOf(text)).toBe(category);
  });

  it("matches whole words only", () => {
    expect(categoryOf("I want to scoffee")).toBe("other");
  });

  it("every row points only at spots the office has", () => {
    const ids = new Set(SPOTS.map((spot) => spot.id));
    for (const row of CATEGORY_ROWS) for (const spot of row.spots) expect(ids.has(spot)).toBe(true);
  });
});
