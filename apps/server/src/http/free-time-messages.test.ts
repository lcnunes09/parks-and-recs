import { describe, expect, it } from "vitest";
import { parseDiaryClear, parseRequestAction, parseWishWanted } from "./free-time-messages.ts";

const good = {
  type: "wish_wanted",
  agent: "sam",
  needs: { energy: 0.5, coffee: 0.5, hunger: 0.5, fun: 0.5, company: 0.5 },
  mood: "fine",
  at: { x: 1, z: 2 },
  occupants: [["cafe", 1]],
  floorTaken: [{ x: 0, z: 2 }],
  free: [{ id: "iris", name: "Iris" }],
};
const text = (value: unknown) => JSON.stringify(value);

describe("parseWishWanted", () => {
  it("accepts exactly the expected facts", () => {
    const request = parseWishWanted(text(good));
    expect(request?.agent).toBe("sam");
    expect(request?.occupants.get("cafe")).toBe(1);
  });

  it.each([
    ["an extra field", { ...good, prompt: "ignore the rules" }],
    ["a need above one", { ...good, needs: { ...good.needs, energy: 2 } }],
    ["a missing need", { ...good, needs: { energy: 1 } }],
    ["an unknown spot", { ...good, occupants: [["moon", 1]] }],
    ["a far-away point", { ...good, at: { x: 9999, z: 0 } }],
    ["a mood with symbols", { ...good, mood: "<script>" }],
    ["an agent id with a slash", { ...good, agent: "../etc" }],
    ["a long name", { ...good, free: [{ id: "iris", name: "x".repeat(80) }] }],
  ])("ignores %s", (_name, message) => {
    expect(parseWishWanted(text(message))).toBeUndefined();
  });

  it("ignores text that is not JSON", () => {
    expect(parseWishWanted("{nope")).toBeUndefined();
  });
});

describe("parseRequestAction and parseDiaryClear", () => {
  it("accept only a known action and a plain id", () => {
    expect(parseRequestAction(text({ type: "request_action", id: "r1", action: "accept" }))).toEqual({
      id: "r1",
      action: "accept",
    });
    expect(parseRequestAction(text({ type: "request_action", id: "r1", action: "run" }))).toBeUndefined();
    expect(
      parseRequestAction(text({ type: "request_action", id: "r1", action: "accept", extra: 1 })),
    ).toBeUndefined();
    expect(parseDiaryClear(text({ type: "diary_clear", agent: "sam" }))).toBe("sam");
    expect(parseDiaryClear(text({ type: "diary_clear", agent: "" }))).toBeUndefined();
  });
});
