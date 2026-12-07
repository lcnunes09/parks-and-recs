import { describe, expect, it } from "vitest";
import { nextFrame, startFrame, tickOf, type DaySettings } from "./day-run.ts";
import { lifeView } from "./life-view.ts";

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
