import { describe, expect, it } from "vitest";
import { seededRandom } from "../view/random.ts";
import { FULL } from "./needs.ts";
import type { SpotId } from "./spots.ts";
import type { AgentLife, Plan, World } from "./step.ts";
import {
  LINE_SECONDS,
  LINES_WAIT_SECONDS,
  NO_CHATS,
  speaking,
  talk,
  withInvite,
  withLines,
  type Chats,
  type SaidAt,
  type Started,
} from "./talk.ts";

function life(id: string, plan: Plan): AgentLife {
  return { id, needs: FULL, at: { x: 0, z: 0 }, plan };
}
const sitting = (id: string, spot: SpotId, seat = 0) =>
  life(id, { kind: "spot", spot, seat, left: 120, playing: false });
const world = (...agents: AgentLife[]): World => ({
  wings: 0,
  agents: new Map(agents.map((a) => [a.id, a])),
});

/** Runs talk for `seconds` in one-second ticks, collecting everything said and every start. */
function run(w: World, seconds: number, options: { canTalk?: boolean; start?: Chats; seed?: number } = {}) {
  const random = seededRandom(options.seed ?? 1);
  let chats = options.start ?? NO_CHATS;
  const said: SaidAt[] = [];
  const started: Started[] = [];
  for (let i = 0; i < seconds; i++) {
    const next = talk(w, chats, 1, random, options.canTalk ?? true);
    chats = next.chats;
    said.push(...next.said);
    started.push(...next.started);
  }
  return { chats, said, started };
}

/** Runs until a meeting starts, so it is waiting for the model's lines. */
function untilMeeting(w: World): Chats {
  const random = seededRandom(1);
  let chats = NO_CHATS;
  for (let i = 0; i < 120; i++) {
    const next = talk(w, chats, 1, random, true);
    chats = next.chats;
    if (next.started.length > 0) return chats;
  }
  throw new Error("No meeting started.");
}

const cafe = world(sitting("builder", "cafe", 0), sitting("reviewer", "cafe", 1));
const MODEL = [
  { speaker: "builder", text: "Late one again. Tea?" },
  { speaker: "reviewer", text: "Tea. Then home." },
];

describe("talk: only lines the model wrote", () => {
  it("No fun budget: two free agents at the café meet, and neither says anything", () => {
    const { said, started, chats } = run(cafe, 300, { canTalk: false });
    expect(said).toEqual([]);
    expect(started).toEqual([]);
    expect(chats.running.size).toBe(0);
  });

  it("starts a meeting with no lines, and names its speakers so the page can ask the office", () => {
    const { said, started } = run(cafe, 90);
    expect(said).toEqual([]);
    expect(started.at(0)).toEqual({ spot: "cafe", speakers: ["builder", "reviewer"] });
    expect(untilMeeting(cafe).running.get("cafe")?.lines).toEqual([]);
  });

  it("A good answer: the speakers say the model's lines in turn, each a bubble and marked fun", () => {
    const chats = untilMeeting(cafe);
    const filled = withLines(chats, "cafe", MODEL);
    const { said, chats: after } = run(cafe, 1, { start: filled });

    expect(said).toEqual([
      { speaker: "builder", text: "Late one again. Tea?", fun: true, spot: "cafe", conversation: "cafe-1" },
    ]);
    expect(speaking(after).get("builder")).toBe("Late one again. Tea?");
    const next = run(cafe, LINE_SECONDS, { start: after });
    expect(next.said.map((line) => line.text)).toEqual(["Tea. Then home."]);
  });

  it("A line written by the model on this computer is marked local, not fun tokens", () => {
    const chats = untilMeeting(cafe);
    const filled = withLines(chats, "cafe", [
      { speaker: "builder", text: "Tea?", source: "local" },
      { speaker: "reviewer", text: "Please." },
    ]);
    const first = run(cafe, 1, { start: filled });
    expect(first.said).toEqual([
      { speaker: "builder", text: "Tea?", source: "local", spot: "cafe", conversation: "cafe-1" },
    ]);
    const second = run(cafe, LINE_SECONDS, { start: first.chats });
    expect(second.said).toEqual([
      { speaker: "reviewer", text: "Please.", fun: true, spot: "cafe", conversation: "cafe-1" },
    ]);
  });

  it("ends a meeting quietly when no lines come in time", () => {
    const chats = untilMeeting(cafe);
    const { chats: later, said } = run(cafe, LINES_WAIT_SECONDS + 1, { start: chats });
    expect(said).toEqual([]);
    expect(later.running.size).toBe(0);
  });

  it("ignores lines for a spot with no meeting, or from someone not in it", () => {
    const chats = untilMeeting(cafe);
    expect(withLines(chats, "sofa", MODEL)).toBe(chats);
    expect(withLines(chats, "cafe", [{ speaker: "qa", text: "Hi" }])).toBe(chats);
  });

  it("Work interrupts: the meeting stops when a speaker leaves", () => {
    const chats = untilMeeting(cafe);
    const filled = withLines(chats, "cafe", MODEL);
    const { said, chats: after } = run(world(sitting("builder", "cafe")), 1, { start: filled });
    expect(said).toEqual([]);
    expect(after.running.size).toBe(0);
  });

  it("Nobody to talk to: an agent alone at a spot starts nothing", () => {
    expect(run(world(sitting("builder", "cafe")), 300).started).toEqual([]);
  });

  it("is calm: the same seed gives the same meetings", () => {
    expect(run(cafe, 300, { seed: 4 }).started).toEqual(run(cafe, 300, { seed: 4 }).started);
  });
});

describe("withInvite", () => {
  it("Ping-pong?: the inviter's model line shows as a bubble for a few seconds", () => {
    const chats = withInvite(NO_CHATS, "qa", "Leo, ping-pong?");
    expect(speaking(chats).get("qa")).toBe("Leo, ping-pong?");
    const { chats: later } = run(world(), LINE_SECONDS, { start: chats });
    expect(speaking(later).has("qa")).toBe(false);
  });
});
