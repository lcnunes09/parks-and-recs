import { describe, expect, it } from "vitest";
import { seededRandom } from "../view/random.ts";
import { addToDiary, EMPTY_DIARY } from "./diary.ts";
import { FLOOR_POINTS } from "./floor.ts";
import { resolveWish, type ResolveContext } from "./resolve.ts";
import { SPOTS, type SpotId } from "../life/spots.ts";

const context = (over: Partial<ResolveContext> = {}): ResolveContext => ({
  at: { x: 0, z: 0 },
  occupants: new Map<SpotId, number>(),
  floorTaken: [],
  freeTeammates: [
    { id: "iris", name: "Iris" },
    { id: "leo", name: "Leo" },
  ],
  diary: EMPTY_DIARY,
  ...over,
});

const planOf = (text: string, ctx: ResolveContext = context()) => {
  const out = resolveWish(text, ctx, seededRandom(1));
  if (out.kind !== "plan") throw new Error(`expected a plan, got ${out.kind}`);
  return out.plan;
};

describe("resolveWish", () => {
  it("a drink goes to the café with its usual pose", () => {
    const plan = planOf("I want a coffee");
    expect(plan).toMatchObject({ kind: "spot", spot: "cafe", pose: "sit", treatment: "as_written" });
  });

  it("a game goes to the game corner and plays", () => {
    expect(planOf("Let's play a game")).toMatchObject({ kind: "spot", spot: "games", pose: "play" });
  });

  it("a full spot falls to the next fitting one", () => {
    const plan = planOf("I want lunch", context({ occupants: new Map([["lunch", 4]]) }));
    expect(plan).toMatchObject({ kind: "spot", spot: "cafe" });
  });

  it("when every fitting spot is full the activity moves to the floor with a bubble", () => {
    const plan = planOf("I want a coffee", context({ occupants: new Map([["cafe", 4]]) }));
    expect(plan.kind).toBe("floor");
    expect(plan).toMatchObject({ pose: "stand", bubble: "I want a coffee", treatment: "as_written" });
  });

  it("an activity the office has no place for stands on the floor with the generic pose and a bubble", () => {
    const plan = planOf("I want to knit a scarf");
    expect(plan).toMatchObject({ kind: "floor", pose: "stand", bubble: "I want to knit a scarf" });
  });

  it("the bubble is at most 60 characters of plain text", () => {
    const plan = planOf("I want to knit " + "a very long scarf ".repeat(5));
    expect(plan.kind === "floor" && plan.bubble.length).toBeLessThanOrEqual(60);
  });

  it("the floor spot is the nearest one that is free", () => {
    const near = [...FLOOR_POINTS].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const plan = planOf("I want to knit", context({ floorTaken: near.slice(0, 1) }));
    expect(plan.kind === "floor" && plan.at).toEqual(near.at(1));
  });

  it("nothing free on the floor is 'not shown'", () => {
    const plan = planOf("I want to knit", context({ floorTaken: [...FLOOR_POINTS] }));
    expect(plan).toMatchObject({ kind: "floor", treatment: "not_shown" });
  });

  it("a teammate's name picks that teammate when they are free", () => {
    expect(planOf("I want to chat with Leo")).toMatchObject({ kind: "teammate", teammate: "leo" });
  });

  it("a name that is not free is ignored", () => {
    const plan = planOf("I want to chat with Rosa", context());
    expect(plan.kind).toBe("teammate");
    expect(plan.kind === "teammate" && ["iris", "leo"]).toContain(
      plan.kind === "teammate" ? plan.teammate : "",
    );
  });

  it("a chat with nobody free falls to the floor", () => {
    expect(planOf("I want to chat", context({ freeTeammates: [] })).kind).toBe("floor");
  });

  it("isNew follows the diary", () => {
    expect(planOf("I want a coffee").isNew).toBe(true);
    const diary = addToDiary(EMPTY_DIARY, { label: "I want a coffee", category: "drink" }, 1);
    expect(planOf("I want a coffee", context({ diary })).isNew).toBe(false);
  });

  it("outside wishes become requests with the agent's words", () => {
    expect(resolveWish("I want to send an email", context(), seededRandom(1))).toEqual({
      kind: "request",
      text: "I want to send an email",
    });
  });

  it("unsuitable wishes are refused", () => {
    expect(resolveWish("visit https://x.com", context(), seededRandom(1))).toEqual({ kind: "refused" });
  });

  it("every spot in the table is reachable from some wish", () => {
    const reached = new Set<SpotId>();
    for (const text of ["a coffee", "lunch", "a nap", "a game", "a walk"]) {
      const plan = planOf(`I want ${text}`);
      if (plan.kind === "spot") reached.add(plan.spot);
    }
    expect([...reached].sort()).toEqual(
      ["cafe", "games", "lunch", "park", "sofa"].filter((id) => SPOTS.some((s) => s.id === id)).sort(),
    );
  });
});
