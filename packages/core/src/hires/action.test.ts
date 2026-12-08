import { describe, expect, it } from "vitest";
import { parseHireAction } from "./action.ts";

describe("parseHireAction", () => {
  it("reads the owner's fixed answers", () => {
    expect(parseHireAction({ action: "hire" })).toEqual({ action: "hire" });
    expect(parseHireAction({ action: "rename", name: "Juno" })).toEqual({ action: "rename", name: "Juno" });
    expect(parseHireAction({ action: "fun-budget", on: false })).toEqual({ action: "fun-budget", on: false });
  });

  it("drops fields it does not know", () => {
    expect(parseHireAction({ action: "hire", extra: 1 })).toEqual({ action: "hire" });
  });

  it.each([
    [{ action: "fire" }],
    [{ action: "rename", name: "a\nb" }],
    [{ action: "look", look: { shirt: "red" } }],
    [{ action: "look", look: { unknown: "#112233" } }],
    ["hire"],
    [null],
  ])("refuses %j", (raw) => {
    expect(parseHireAction(raw)).toBeUndefined();
  });
});
