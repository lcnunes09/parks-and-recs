import { describe, expect, it } from "vitest";
import { nextFrame, startFrame, tickOf, type DaySettings } from "./day-run.ts";
import { isLifeView, lifeView } from "./life-view.ts";

const settings: DaySettings = { seats: new Map([["builder", 4]]), canTalk: false };
const start = tickOf(new Date(2026, 11, 7, 10, 0, 0).getTime());

describe("lifeView", () => {
  it("is plain data a window can be sent as JSON: who is where, the pets, you and who is speaking", () => {
    const frame = nextFrame(startFrame(start, "office", settings), [], settings).frame;
    const view = lifeView(frame);

    expect(view.tick).toBe(start + 1);
    expect(view.agents.map((agent) => agent.id)).toEqual(["builder"]);
    expect(view.pets).toBe(frame.pets);
    expect(view.ceo).toBe(frame.ceo);
    expect(view.speaking).toEqual([]);
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
  });

  it("leaves out the office's seed and random numbers, which only the office needs", () => {
    const view = lifeView(startFrame(start, "office", settings));

    expect(Object.keys(view).sort()).toEqual(["agents", "ceo", "pets", "speaking", "tick", "wings"]);
  });

  it("names each person speaking with what they are saying", () => {
    const frame = startFrame(start, "office", settings);
    const chatting = {
      ...frame,
      chats: { ...frame.chats, solos: new Map([["builder", { text: "Coffee?", left: 3 }]]) },
    };

    expect(lifeView(chatting).speaking).toEqual([{ speaker: "builder", text: "Coffee?" }]);
  });
});

describe("an agent doing something of its own", () => {
  it("its words show in a bubble over it, unless it is speaking in a chat", () => {
    const frame = startFrame(start, "office", settings);
    const sam = frame.world.agents.get("builder");
    if (sam === undefined) throw new Error("builder is not in the world");
    const doing = {
      ...frame,
      world: {
        ...frame.world,
        agents: new Map([
          ["builder", { ...sam, plan: { kind: "doing" as const, left: 60, bubble: "Stretching" } }],
        ]),
      },
    };
    expect(lifeView(doing).speaking).toEqual([{ speaker: "builder", text: "Stretching" }]);

    const chatting = {
      ...doing,
      chats: { ...doing.chats, solos: new Map([["builder", { text: "Coffee?", left: 3 }]]) },
    };
    expect(lifeView(chatting).speaking).toEqual([{ speaker: "builder", text: "Coffee?" }]);
  });
});

describe("isLifeView", () => {
  const view = () =>
    JSON.parse(JSON.stringify(lifeView(startFrame(start, "office", settings)))) as Record<string, unknown>;

  it("accepts a frame the office sent, after a trip through JSON", () => {
    expect(isLifeView(view())).toBe(true);
  });

  it.each([
    ["no tick", { tick: "soon" }],
    ["no wings", { wings: undefined }],
    ["an agent without a place", { agents: [{ id: "builder", plan: { kind: "desk" }, needs: {} }] }],
    ["an agent without a plan", { agents: [{ id: "builder", at: { x: 0, z: 0 }, needs: {} }] }],
    ["a pet nowhere", { pets: [{ id: "pixel", plan: { kind: "nap" } }] }],
    ["you nowhere", { ceo: { plan: { kind: "desk" } } }],
    ["a bubble without words", { speaking: [{ speaker: "builder" }] }],
    ["a place that is not a number", { ceo: { at: { x: "1", z: 0 }, plan: { kind: "desk" } } }],
  ])("refuses a frame with %s, so the room never draws half a person", (_, broken) => {
    expect(isLifeView({ ...view(), ...broken })).toBe(false);
  });

  it("refuses anything that is not a frame", () => {
    expect(isLifeView(undefined)).toBe(false);
    expect(isLifeView([])).toBe(false);
  });
});
