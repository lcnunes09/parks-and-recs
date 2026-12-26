import { describe, expect, it } from "vitest";
import { FREE_TIME } from "./config.ts";
import { addWant, closeMetWants, expireWants, openWantsOf, sharedWants, type Want } from "./wants.ts";

const min = (n: number) => n * 60_000;
let counter = 0;
const id = () => `w${String(++counter)}`;

describe("wants", () => {
  it("keeps a want and lists it as open", () => {
    const wants = addWant([], "sam", "I would like company for a walk", min(1), id);
    expect(openWantsOf(wants, "sam").map((w) => w.text)).toEqual(["I would like company for a walk"]);
  });

  it("keeps at most three open per agent", () => {
    let wants: readonly Want[] = [];
    for (const text of ["a walk", "a nap", "a game", "a coffee"])
      wants = addWant(wants, "sam", `I want ${text}`, min(1), id);
    expect(openWantsOf(wants, "sam")).toHaveLength(FREE_TIME.openWants);
  });

  it("the same want again only refreshes it", () => {
    let wants = addWant([], "sam", "I want a walk", min(1), id);
    wants = addWant(wants, "sam", "I want a walk!", min(30), id);
    expect(wants).toHaveLength(1);
    expect(wants[0]?.lastMentionAt).toBe(min(30));
  });

  it("unsuitable or outside text is not kept as a want", () => {
    expect(addWant([], "sam", "visit https://x.com", min(1), id)).toEqual([]);
    expect(addWant([], "sam", "I want to send an email", min(1), id)).toEqual([]);
  });

  it("a want closes when a later wish resolves to the same category", () => {
    const wants = addWant([], "sam", "I want a walk by the lake", min(1), id);
    const after = closeMetWants(wants, "sam", "walk", min(5));
    expect(openWantsOf(after, "sam")).toEqual([]);
    expect(after[0]?.closedAt).toBe(min(5));
  });

  it("a want closes after 90 minutes without a mention", () => {
    const wants = addWant([], "sam", "I want a nap", min(0), id);
    expect(openWantsOf(expireWants(wants, min(89)), "sam")).toHaveLength(1);
    expect(openWantsOf(expireWants(wants, min(91)), "sam")).toHaveLength(0);
  });

  it("teammates' wants reach the next prompt: names and text only, at most three, never the agent's own", () => {
    let wants: readonly Want[] = [];
    wants = addWant(wants, "sam", "I want a walk", min(1), id);
    wants = addWant(wants, "iris", "I want a nap", min(1), id);
    wants = addWant(wants, "leo", "I want a game", min(1), id);
    wants = addWant(wants, "kenji", "I want a coffee", min(1), id);
    wants = addWant(wants, "rosa", "I want lunch", min(1), id);
    const shared = sharedWants(
      wants,
      "sam",
      new Map([
        ["iris", "Iris"],
        ["leo", "Leo"],
        ["kenji", "Kenji"],
        ["rosa", "Rosa"],
        ["sam", "Sam"],
      ]),
    );
    expect(shared).toHaveLength(FREE_TIME.sharedWants);
    expect(shared.every((s) => Object.keys(s).sort().join() === "name,text")).toBe(true);
    expect(shared.some((s) => s.name === "Sam")).toBe(false);
  });

  it("only free teammates' wants are shared", () => {
    const wants = addWant(
      addWant([], "iris", "I want a nap", min(1), id),
      "leo",
      "I want a game",
      min(1),
      id,
    );
    expect(sharedWants(wants, "sam", new Map([["iris", "Iris"]])).map((s) => s.name)).toEqual(["Iris"]);
  });
});
