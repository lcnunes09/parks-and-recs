import { describe, expect, it, vi } from "vitest";
import { applyHireAction, type HiresPort } from "./hire-action.ts";

function fakeDesk() {
  const calls: string[] = [];
  const desk: HiresPort = {
    view: () => ({ waiting: [], hired: [], strangers: [], stillReporting: [] }),
    introduce: () => "taken",
    hire: (id) => {
      calls.push(`hire:${id}`);
      return "ok";
    },
    decline: (id) => {
      calls.push(`decline:${id}`);
      return "ok";
    },
    letGo: (id) => {
      calls.push(`let-go:${id}`);
      return "ok";
    },
    rename: (id, name) => {
      calls.push(`rename:${id}:${name}`);
      return "ok";
    },
    changeLook: (id, look) => {
      calls.push(`look:${id}:${look.style ?? ""}`);
      return "ok";
    },
    setFunBudget: (id, on) => {
      calls.push(`fun-budget:${id}:${String(on)}`);
      return "ok";
    },
    hireStranger: (id) => {
      calls.push(`hire-stranger:${id}`);
      return "ok";
    },
    ignoreStranger: (id) => {
      calls.push(`ignore-stranger:${id}`);
    },
  };
  return { desk, calls, spy: vi.spyOn(desk, "ignoreStranger") };
}

describe("applyHireAction", () => {
  it.each([
    [{ action: "hire" as const }, "hire:wren"],
    [{ action: "decline" as const }, "decline:wren"],
    [{ action: "let-go" as const }, "let-go:wren"],
    [{ action: "rename" as const, name: "Juno" }, "rename:wren:Juno"],
    [{ action: "look" as const, look: { style: "afro" as const } }, "look:wren:afro"],
    [{ action: "fun-budget" as const, on: true }, "fun-budget:wren:true"],
    [{ action: "hire-stranger" as const }, "hire-stranger:wren"],
    [{ action: "ignore-stranger" as const }, "ignore-stranger:wren"],
  ])("dispatches %j to the matching HiresPort method", (action, expected) => {
    const { desk, calls } = fakeDesk();

    expect(applyHireAction(desk, "wren", action)).toBe("ok");
    expect(calls).toEqual([expected]);
  });
});
