import { describe, expect, it } from "vitest";
import { parseDiaryClear, parseRequestAction } from "./free-time-messages.ts";

const text = (value: unknown) => JSON.stringify(value);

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
