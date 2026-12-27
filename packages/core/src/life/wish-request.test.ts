import { describe, expect, it } from "vitest";
import { STATUS } from "../view/status.ts";
import { FULL } from "./needs.ts";
import { aboutToChoose, ASK_AHEAD_SECONDS, roomFacts } from "./wish-request.ts";
import { nextFrame, startFrame, tickOf, type DaySettings, type LifeFrame } from "./day-run.ts";
import type { AgentLife, Plan } from "./step.ts";

const settings: DaySettings = {
  seats: new Map([
    ["sam", 1],
    ["iris", 2],
    ["leo", 3],
  ]),
  canTalk: false,
};
const frame0 = startFrame(tickOf(new Date(2026, 11, 7, 10, 0, 0).getTime()), "office", settings);

function with_(frame: LifeFrame, id: string, change: Partial<AgentLife>): LifeFrame {
  const agent = frame.world.agents.get(id);
  if (agent === undefined) throw new Error(id);
  const agents = new Map(frame.world.agents).set(id, { ...agent, ...change });
  return { ...frame, world: { ...frame.world, agents } };
}
const at = (plan: Plan) => ({ plan });

describe("who is about to choose a break", () => {
  const free = (id: string, frame: LifeFrame) => {
    const agent = frame.world.agents.get(id);
    return agent !== undefined && aboutToChoose(agent, STATUS[frame.states.get(id) ?? "idle"].group);
  };

  it("a free agent whose rest at the desk is nearly over", () => {
    const soon = with_(frame0, "sam", at({ kind: "desk", rest: ASK_AHEAD_SECONDS }));
    const later = with_(frame0, "sam", at({ kind: "desk", rest: ASK_AHEAD_SECONDS + 1 }));
    expect(free("sam", soon)).toBe(true);
    expect(free("sam", later)).toBe(false);
  });

  it("a free agent whose stay at a spot is nearly over", () => {
    const soon = with_(frame0, "sam", at({ kind: "spot", spot: "cafe", seat: 0, left: 10, playing: false }));
    expect(free("sam", soon)).toBe(true);
  });

  it("not one who is busy, away, walking, or already holding a wish", () => {
    const base = with_(frame0, "sam", at({ kind: "desk", rest: 5 }));
    const busy = { ...base, states: new Map(base.states).set("sam", "thinking" as const) };
    expect(free("sam", busy)).toBe(false);
    expect(free("sam", with_(base, "sam", at({ kind: "away" })))).toBe(false);
    expect(
      free("sam", with_(base, "sam", at({ kind: "walk", target: { place: "desk" }, route: [], walked: 0 }))),
    ).toBe(false);
    expect(free("sam", with_(base, "sam", { wish: { kind: "spot", spot: "cafe" } }))).toBe(false);
  });
});

describe("the facts a wish is asked with", () => {
  it("are needs, where the agent is, who is at each spot, taken floor points and free teammates", () => {
    let frame = with_(frame0, "iris", at({ kind: "spot", spot: "cafe", seat: 0, left: 99, playing: false }));
    frame = with_(frame, "leo", {
      plan: { kind: "doing", left: 50, bubble: "Stretching" },
      at: { x: 3.5, z: 2 },
    });
    const facts = roomFacts(frame, "sam", settings);
    expect(facts?.needs).toEqual(FULL);
    expect(facts?.at).toEqual(frame.world.agents.get("sam")?.at);
    expect(facts?.occupants.get("cafe")).toBe(1);
    expect(facts?.floorTaken).toEqual([{ x: 3.5, z: 2 }]);
    expect(facts?.free.map((mate) => mate.id).sort()).toEqual(["iris", "leo"]);
  });

  it("count someone walking to a spot, and a floor point someone is walking to", () => {
    let frame = with_(frame0, "iris", {
      plan: { kind: "walk", target: { place: "games", seat: 0 }, route: [{ x: 1, z: 1 }], walked: 0 },
    });
    frame = with_(frame, "leo", {
      plan: {
        kind: "walk",
        target: { place: "doing", bubble: "x" },
        route: [
          { x: 0, z: 0 },
          { x: -3, z: 2 },
        ],
        walked: 0,
      },
    });
    const facts = roomFacts(frame, "sam", settings);
    expect(facts?.occupants.get("games")).toBe(1);
    expect(facts?.floorTaken).toEqual([{ x: -3, z: 2 }]);
  });

  it("leave out teammates who are busy or away", () => {
    let frame = with_(frame0, "iris", at({ kind: "away" }));
    frame = { ...frame, states: new Map(frame.states).set("leo", "thinking" as const) };
    expect(roomFacts(frame, "sam", settings)?.free).toEqual([]);
  });

  it("are undefined for someone not in the room", () => {
    expect(roomFacts(frame0, "stranger", settings)).toBeUndefined();
    expect(nextFrame(frame0, [], settings).frame.tick).toBe(frame0.tick + 1);
  });
});
