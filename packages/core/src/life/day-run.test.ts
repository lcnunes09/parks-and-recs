import { describe, expect, it } from "vitest";
import { daySeed, nextFrame, startFrame, tickOf, type DaySettings, type LifeInput } from "./day-run.ts";
import { tellSpot } from "./pets.ts";
import type { Started } from "./talk.ts";
import { placeForSeat } from "../view/places.ts";

// 10:00:00 local time on a fixed day, so tests never land in the lunch rush by accident.
const TEN_AM = new Date(2026, 11, 7, 10, 0, 0).getTime();
const START = tickOf(TEN_AM);
const settings: DaySettings = {
  seats: new Map([
    ["builder", 4],
    ["reviewer", 5],
  ]),
  canTalk: false,
};

/** Runs `ticks` seconds of the day from START, feeding each tick the inputs that fall inside it. */
function run(seed: string, ticks: number, inputs: readonly LifeInput[] = []) {
  let frame = startFrame(START, seed, settings);
  for (let i = 0; i < ticks; i += 1) frame = nextFrame(frame, inputs, settings).frame;
  return frame;
}

const status = (
  at: number,
  id: string,
  agentId: string,
  state: "idle" | "thinking" | "blocked",
): LifeInput => ({
  at,
  id,
  kind: "status",
  agentId,
  state,
});

describe("one second of the office day", () => {
  it("numbers every second of real time the same way on every computer", () => {
    expect(tickOf(TEN_AM)).toBe(TEN_AM / 1000);
    expect(tickOf(TEN_AM + 999)).toBe(TEN_AM / 1000);
    expect(tickOf(TEN_AM + 1000)).toBe(TEN_AM / 1000 + 1);
  });

  it("puts the whole team in the room from the first second, at their desks", () => {
    const frame = startFrame(START, "office", settings);

    expect([...frame.world.agents.keys()]).toEqual(["builder", "reviewer"]);
    expect(frame.tick).toBe(START);
  });

  it("Same seed: two offices with the same seed and the same inputs live exactly the same day", () => {
    const inputs = [status(TEN_AM + 2_500, "a", "builder", "thinking")];

    expect(run("office", 120, inputs)).toEqual(run("office", 120, inputs));
  });

  it("a different seed gives a different day", () => {
    expect(run("office", 300)).not.toEqual(run("another office", 300));
  });

  it("a new day gets a new seed, from the computer's local date", () => {
    const today = daySeed(new Date(2026, 11, 7, 23, 59, 59), "office");

    expect(daySeed(new Date(2026, 11, 7, 0, 0, 1), "office")).toBe(today);
    expect(daySeed(new Date(2026, 11, 8, 0, 0, 0), "office")).not.toBe(today);
  });

  it("re-seeds at local midnight, so the new day plays out the same everywhere", () => {
    const beforeMidnight = tickOf(new Date(2026, 11, 7, 23, 59, 58).getTime());
    const frame = startFrame(beforeMidnight, "office", settings);
    const after = nextFrame(nextFrame(frame, [], settings).frame, [], settings).frame;

    expect(frame.seed).toBe(daySeed(new Date(2026, 11, 7), "office"));
    expect(after.seed).toBe(daySeed(new Date(2026, 11, 8), "office"));
  });

  it("starts each new day fresh at local midnight, keeping what everyone is doing", () => {
    const beforeMidnight = tickOf(new Date(2026, 11, 7, 23, 59, 58).getTime());
    const midnight = tickOf(new Date(2026, 11, 8).getTime());
    let frame = startFrame(beforeMidnight, "office", settings);
    frame = nextFrame(
      frame,
      [status(beforeMidnight * 1000 + 10, "a", "builder", "thinking")],
      settings,
    ).frame;
    for (let i = 0; i < 5; i += 1) frame = nextFrame(frame, [], settings).frame;
    frame = nextFrame(frame, [], settings).frame;

    // The office that ran through midnight is in the same place as one that started at midnight.
    const atMidnight = startFrame(midnight, "office", settings);
    const ranThrough = (() => {
      let f = startFrame(beforeMidnight, "office", settings);
      f = nextFrame(f, [status(beforeMidnight * 1000 + 10, "a", "builder", "thinking")], settings).frame;
      return nextFrame(f, [], settings).frame;
    })();
    expect(ranThrough.tick).toBe(midnight);
    expect(ranThrough).toEqual({
      ...atMidnight,
      states: new Map(atMidnight.states).set("builder", "thinking"),
    });
    expect(frame.tick).toBe(midnight + 5);
  });

  it("applies an input in the second it happened, not before", () => {
    const at = TEN_AM + 1_500; // half way through the second tick
    const inputs = [status(at, "a", "builder", "thinking")];
    let frame = startFrame(START, "office", settings);

    frame = nextFrame(frame, inputs, settings).frame;
    expect(frame.states.get("builder")).toBe("idle");
    frame = nextFrame(frame, inputs, settings).frame;
    expect(frame.states.get("builder")).toBe("thinking");
  });

  it("applies inputs in the order they happened, whatever order they arrived in", () => {
    const first = status(TEN_AM + 200, "a", "builder", "thinking");
    const second = status(TEN_AM + 700, "b", "builder", "idle");
    const frame = startFrame(START, "office", settings);

    expect(nextFrame(frame, [second, first], settings).frame.states.get("builder")).toBe("idle");
    expect(nextFrame(frame, [first, second], settings).frame.states.get("builder")).toBe("idle");
  });

  it("breaks a tie at the same millisecond by the input's id, so every computer picks the same order", () => {
    const a = status(TEN_AM + 200, "a", "builder", "thinking");
    const b = status(TEN_AM + 200, "b", "builder", "idle");
    const frame = startFrame(START, "office", settings);

    expect(nextFrame(frame, [b, a], settings).frame.states.get("builder")).toBe("idle");
  });

  it("ignores a status for someone who is not on the team", () => {
    const frame = startFrame(START, "office", settings);
    const next = nextFrame(frame, [status(TEN_AM + 100, "a", "stranger", "thinking")], settings).frame;

    expect(next.states.has("stranger")).toBe(false);
  });

  it("a wish from free-time choices is held by a free agent for its next break", () => {
    const wish = { kind: "spot", spot: "games" } as const;
    const input: LifeInput = { at: TEN_AM + 100, id: "w", kind: "wish", agent: "builder", wish };
    const frame = nextFrame(startFrame(START, "office", settings), [input], settings).frame;

    const held = frame.world.agents.get("builder");
    expect(held?.wish).toEqual(wish);
  });

  it("drops a wish that comes late: for someone working, away, still walking or not on the team", () => {
    const wish = { kind: "spot", spot: "games" } as const;
    const at = (agent: string, id: string): LifeInput => ({
      at: TEN_AM + 500,
      id,
      kind: "wish",
      agent,
      wish,
    });
    const heldBy = (frame: ReturnType<typeof startFrame>, id: string) => frame.world.agents.get(id)?.wish;

    const busy = nextFrame(
      startFrame(START, "office", settings),
      [status(TEN_AM + 100, "s", "builder", "thinking"), at("builder", "w1")],
      settings,
    ).frame;
    expect(heldBy(busy, "builder")).toBeUndefined();

    const stranger = nextFrame(startFrame(START, "office", settings), [at("stranger", "w2")], settings).frame;
    expect(stranger.world.agents.has("stranger")).toBe(false);
  });

  it("switching free-time choices off clears every offer and every activity's bubble at once", () => {
    const wish = { kind: "floor", at: { x: 3.5, z: 2 }, bubble: "Stretching" } as const;
    let frame = startFrame(START, "office", settings);
    const builder = frame.world.agents.get("builder");
    const reviewer = frame.world.agents.get("reviewer");
    if (builder === undefined || reviewer === undefined) throw new Error("team missing");
    frame = {
      ...frame,
      world: {
        ...frame.world,
        agents: new Map([
          [
            "builder",
            {
              ...builder,
              at: { x: 3.5, z: 2 },
              plan: { kind: "doing" as const, left: 60, bubble: "Stretching" },
            },
          ],
          ["reviewer", { ...reviewer, wish }],
        ]),
      },
    };
    const off: LifeInput = { at: TEN_AM + 100, id: "off", kind: "wishes_off" };

    const next = nextFrame(frame, [off], settings).frame;

    expect(next.world.agents.get("reviewer")?.wish).toBeUndefined();
    expect(next.world.agents.get("builder")?.plan.kind).not.toBe("doing");
    // The one who was standing on the floor heads for its desk, and nothing is left to say in a bubble.
    expect(next.world.agents.get("builder")?.plan.kind).toBe("walk");
  });

  it("You walk: your walk starts in the second you clicked, to a spot or to a place", () => {
    const frame = startFrame(START, "office", settings);
    const toSpot = nextFrame(
      frame,
      [{ at: TEN_AM + 10, id: "w", kind: "walk", to: { x: 2, z: 3 } }],
      settings,
    );
    const toCafe = nextFrame(frame, [{ at: TEN_AM + 10, id: "w", kind: "walk", place: "cafe" }], settings);

    expect(toSpot.frame.ceo.plan.kind).toBe("walk");
    expect(toCafe.frame.ceo.plan).toMatchObject({ kind: "walk", place: "cafe" });
  });

  it("model-written lines for a meeting arrive as an input, and are then said in turn", () => {
    const talking = { ...settings, canTalk: true };
    let frame = startFrame(START, "office", talking);
    // Live until two people sit together and a meeting starts, waiting for its lines.
    let meeting: Started | undefined;
    for (let i = 0; i < 7_200 && meeting === undefined; i += 1) {
      const lived = nextFrame(frame, [], talking);
      frame = lived.frame;
      meeting = lived.started[0];
    }
    if (meeting === undefined) throw new Error("no meeting in two hours");
    const [first = "", second = ""] = meeting.speakers;
    const lines = [
      { speaker: first, text: "Coffee?" },
      { speaker: second, text: "Always." },
    ];
    const at = frame.tick * 1000 + 10;

    const said: string[] = [];
    let next = nextFrame(frame, [{ at, id: "l", kind: "lines", spot: meeting.spot, lines }], talking);
    for (let i = 0; i < 20; i += 1) {
      said.push(...next.said.map((line) => line.text));
      next = nextFrame(next.frame, [], talking);
    }
    expect(said).toEqual(["Coffee?", "Always."]);
  });

  it("an invite the model wrote shows over the inviter", () => {
    const frame = startFrame(START, "office", settings);
    const input: LifeInput = {
      at: TEN_AM + 10,
      id: "i",
      kind: "invite",
      speaker: "builder",
      text: "Join me?",
    };

    expect(nextFrame(frame, [input], settings).frame.chats.solos.get("builder")?.text).toBe("Join me?");
  });

  it("says what really happened in the second, for the chat", () => {
    // Free agents get up now and then: over ten minutes somebody moves.
    let frame = startFrame(START, "office", settings);
    const moves = [];
    for (let i = 0; i < 600; i += 1) {
      const next = nextFrame(frame, [], settings);
      moves.push(...next.moves);
      frame = next.frame;
    }

    expect(moves.length).toBeGreaterThan(0);
  });
});

describe("Pixel comes to tell you, in the shared day (spec: needs-you-alert)", () => {
  const pixelAt = (frame: ReturnType<typeof run>) => frame.pets.find((pet) => pet.id === "pixel")?.at;
  const besideBuilder = tellSpot(placeForSeat(4));
  const besideReviewer = tellSpot(placeForSeat(5));

  it("The longest wait first: Pixel sits beside the desk of whoever started waiting first", () => {
    const inputs = [
      status(TEN_AM + 500, "a", "reviewer", "blocked"),
      status(TEN_AM + 9_500, "b", "builder", "blocked"),
    ];
    expect(pixelAt(run("office", 90, inputs))).toEqual(besideReviewer);
  });

  it("moves to the next one when the first wait ends", () => {
    const inputs = [
      status(TEN_AM + 500, "a", "reviewer", "blocked"),
      status(TEN_AM + 1_500, "b", "builder", "blocked"),
      status(TEN_AM + 60_500, "c", "reviewer", "thinking"),
    ];
    expect(pixelAt(run("office", 150, inputs))).toEqual(besideBuilder);
  });

  it("stays at his naps while the switch is off, and goes when it is turned back on", () => {
    const waiting = status(TEN_AM + 500, "a", "builder", "blocked");
    const off: LifeInput = { at: TEN_AM + 200, id: "off", kind: "pixel_alert", on: false };
    const on: LifeInput = { at: TEN_AM + 90_500, id: "on", kind: "pixel_alert", on: true };
    expect(pixelAt(run("office", 90, [off, waiting]))).not.toEqual(besideBuilder);
    expect(pixelAt(run("office", 180, [off, waiting, on]))).toEqual(besideBuilder);
  });

  it("starts with the switch the office kept", () => {
    expect(startFrame(START, "office", { ...settings, pixelAlert: false }).pixelAlert).toBe(false);
    expect(startFrame(START, "office", settings).pixelAlert).toBe(true);
  });
});
