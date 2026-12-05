import { describe, expect, it } from "vitest";
import { seededRandom } from "../random.ts";
import { EXCHANGES } from "./exchanges.ts";
import type { Mood } from "./mood.ts";
import { FULL } from "./needs.ts";
import type { SpotId } from "./spots.ts";
import type { AgentLife, Plan, World } from "./step.ts";
import {
  LINE_SECONDS,
  NO_CHATS,
  speaking,
  talk,
  withLines,
  type Chats,
  type SaidAt,
  type TalkFacts,
} from "./talk.ts";

const AFTERNOON = 15 * 60;
const noMoods: ReadonlyMap<string, Mood> = new Map();

function life(id: string, plan: Plan): AgentLife {
  return { id, needs: FULL, at: { x: 0, z: 0 }, plan };
}
const sitting = (id: string, spot: SpotId, seat = 0) =>
  life(id, { kind: "spot", spot, seat, left: 120, playing: false });
const world = (...agents: AgentLife[]): World => ({
  wings: 0,
  agents: new Map(agents.map((a) => [a.id, a])),
});

/** Runs talk for `seconds` in one-second ticks, collecting everything said. */
function run(
  w: World,
  seconds: number,
  seed = 1,
  start: Chats = NO_CHATS,
  minute = AFTERNOON,
  moods = noMoods,
  facts: TalkFacts = {},
) {
  const random = seededRandom(seed);
  let chats = start;
  const said: SaidAt[] = [];
  for (let i = 0; i < seconds; i++) {
    const next = talk(w, chats, 1, random, minute, moods, facts);
    chats = next.chats;
    said.push(...next.said);
  }
  return { chats, said };
}

/** Runs until the first line is said, so a conversation is running. */
function untilTalking(w: World, seed = 1) {
  const random = seededRandom(seed);
  let chats = NO_CHATS;
  for (let i = 0; i < 120; i++) {
    const next = talk(w, chats, 1, random, AFTERNOON, noMoods);
    chats = next.chats;
    if (next.said.length > 0) return { chats, first: next.said[0], started: next.started, random };
  }
  throw new Error("nobody spoke");
}

describe("talk", () => {
  it("Coffee talk: two free agents at the café take turns, each line answering the one before", () => {
    const { said } = run(world(sitting("iris", "cafe", 0), sitting("kenji", "cafe", 1)), 120);

    expect(said.length).toBeGreaterThanOrEqual(2);
    expect(said.every((line) => line.spot === "cafe")).toBe(true);
    expect(said.at(1)?.speaker).not.toBe(said.at(0)?.speaker);
  });

  it("An answer, not a new remark: the second line is the other agent's, from the same exchange", () => {
    const w = world(sitting("iris", "lunch", 0), sitting("sam", "lunch", 1));
    for (let seed = 1; seed <= 10; seed++) {
      const [first, second] = run(w, 80, seed).said;
      if (!first || !second) throw new Error("no conversation");
      expect(second.speaker).not.toBe(first.speaker);
      const exchange = EXCHANGES.find((e) => e.lines[0] === first.text);
      expect(exchange?.lines[1]).toBe(second.text);
    }
  });

  it("A thank-you for a hand-off: Leo can thank Priya by name for picking it up", () => {
    const w = world(sitting("leo", "cafe", 0), sitting("priya", "cafe", 1));
    const facts: TalkFacts = {
      names: new Map([
        ["leo", "Leo"],
        ["priya", "Priya"],
      ]),
      handoffs: new Set(["leo>priya"]),
    };
    const thanks = [];
    for (let seed = 1; seed <= 20; seed++)
      thanks.push(
        ...run(w, 80, seed, NO_CHATS, AFTERNOON, noMoods, facts).said.filter((l) => l.speaker === "leo"),
      );
    expect(thanks.some((line) => line.text.includes("Priya") && /thank/i.test(line.text))).toBe(true);
  });

  it("An afternoon at the café: ten conversations in an hour, no two the same", () => {
    const w = world(sitting("iris", "cafe", 0), sitting("kenji", "cafe", 1));
    const { said } = run(w, 3600, 5);
    const openers = said.filter((line, i) => {
      const before = said.at(i - 1);
      return (
        i === 0 ||
        before === undefined ||
        !EXCHANGES.some((e) => e.lines.includes(before.text) && e.lines.includes(line.text))
      );
    });
    const used = EXCHANGES.filter((e) => openers.some((line) => line.text === e.lines[0]));

    expect(used.length).toBeGreaterThanOrEqual(10);
    expect(openers.length).toBe(new Set(openers.map((line) => line.text)).size);
  });

  it("Only office facts: every line comes from the written exchanges, with names filled in", () => {
    const w = world(sitting("iris", "park", 0), sitting("kenji", "park", 1));
    const facts: TalkFacts = {
      names: new Map([
        ["iris", "Iris"],
        ["kenji", "Kenji"],
      ]),
    };
    const all = new Set(
      EXCHANGES.flatMap((e) => e.lines).flatMap((line) =>
        ["Iris", "Kenji"].flatMap((a) =>
          ["Iris", "Kenji"].map((b) => line.replaceAll("{a}", a).replaceAll("{b}", b)),
        ),
      ),
    );
    for (const line of run(w, 900, 2, NO_CHATS, AFTERNOON, noMoods, facts).said)
      expect(all.has(line.text)).toBe(true);
  });

  it("shows the line being said over the speaker, for a few seconds", () => {
    const w = world(sitting("iris", "cafe", 0), sitting("kenji", "cafe", 1));
    const { chats, first } = untilTalking(w);
    expect(speaking(chats)).toEqual(new Map([[first?.speaker, first?.text]]));

    // Still showing just before the line's time is up, then the next speaker's line.
    const random = seededRandom(3);
    const held = talk(w, chats, LINE_SECONDS - 1, random, AFTERNOON, noMoods);
    expect(held.said).toEqual([]);
    const next = talk(w, held.chats, 1, random, AFTERNOON, noMoods);
    expect(next.said[0]?.speaker).not.toBe(first?.speaker);
  });

  it("Nobody to talk to: an agent alone at a spot says nothing", () => {
    expect(run(world(sitting("rosa", "sofa")), 300).said).toEqual([]);
  });

  it("does not count someone still walking to the spot", () => {
    const walking = life("leo", { kind: "walk", target: { place: "cafe", seat: 1 }, route: [], walked: 0 });
    expect(run(world(sitting("iris", "cafe"), walking), 120).said).toEqual([]);
  });

  it("Work interrupts: the conversation stops when a speaker leaves", () => {
    const both = world(sitting("iris", "cafe", 0), sitting("kenji", "cafe", 1));
    const started = untilTalking(both);
    expect(started.chats.running.has("cafe")).toBe(true);

    const kenjiGoes = world(sitting("iris", "cafe", 0), life("kenji", { kind: "desk", rest: undefined }));
    const after = run(kenjiGoes, 1, 2, started.chats);
    expect(after.chats.running.has("cafe")).toBe(false);
    expect(speaking(after.chats).size).toBe(0);
  });

  it("runs one conversation per spot, and spots talk on their own", () => {
    const w = world(
      sitting("iris", "cafe", 0),
      sitting("kenji", "cafe", 1),
      sitting("leo", "cafe", 2),
      sitting("rosa", "lunch", 0),
      sitting("otto", "lunch", 1),
    );
    const { chats, said } = run(w, 200);
    expect(chats.running.size).toBeLessThanOrEqual(2);
    expect(new Set(said.map((line) => line.spot))).toEqual(new Set(["cafe", "lunch"]));
  });

  it("Two spots at once: each line carries its conversation, so the log can keep them together", () => {
    const w = world(
      sitting("iris", "cafe", 0),
      sitting("kenji", "cafe", 1),
      sitting("leo", "games", 0),
      sitting("sam", "games", 1),
    );
    const { said } = run(w, 200, 4);
    const ids = (spot: SpotId) => new Set(said.filter((l) => l.spot === spot).map((l) => l.conversation));

    expect(ids("cafe").size).toBeGreaterThanOrEqual(1);
    expect(ids("games").size).toBeGreaterThanOrEqual(1);
    for (const id of ids("cafe")) expect(ids("games").has(id)).toBe(false);
    const first = said.find((l) => l.spot === "cafe");
    const sameTalk = said.filter((l) => l.conversation === first?.conversation);
    expect(sameTalk.length).toBeGreaterThanOrEqual(2);
  });

  it("is calm: the same seed gives the same conversations", () => {
    const w = world(sitting("iris", "park", 0), sitting("kenji", "park", 1));
    expect(run(w, 300, 7).said).toEqual(run(w, 300, 7).said);
  });

  it("mixes in mood and time-of-day exchanges", () => {
    const w = world(sitting("iris", "lunch", 0), sitting("kenji", "lunch", 1));
    const moods = new Map<string, Mood>([
      ["iris", "hungry"],
      ["kenji", "hungry"],
    ]);
    const texts = new Set<string>();
    for (let seed = 1; seed <= 20; seed++)
      for (const line of run(w, 600, seed, NO_CHATS, 12 * 60 + 15, moods).said) texts.add(line.text);
    const opened = (when: (e: (typeof EXCHANGES)[number]) => boolean) =>
      EXCHANGES.filter(when).some((e) => texts.has(e.lines[0] ?? ""));
    expect(opened((e) => e.when.mood === "hungry")).toBe(true);
    expect(opened((e) => e.when.part === "lunch")).toBe(true);
  });
});

describe("model-written lines", () => {
  const cafe = () => world(sitting("iris", "cafe", 0), sitting("kenji", "cafe", 1));

  it("names each conversation as it starts, with its speakers, so the page can ask the office for lines", () => {
    const { started } = untilTalking(cafe());
    expect(started).toHaveLength(1);
    expect(started.at(0)).toMatchObject({ spot: "cafe", part: "afternoon" });
    expect([...(started.at(0)?.speakers ?? [])].sort()).toEqual(["iris", "kenji"]);
  });

  it("A good answer: after the opening line, the speakers say the model's lines in turn, marked fun", () => {
    const w = cafe();
    const { chats, random } = untilTalking(w);
    const fun = [
      { speaker: "kenji", text: "Best coffee in the park." },
      { speaker: "iris", text: "You say that every morning." },
    ];

    let next = withLines(chats, "cafe", fun);
    const said: SaidAt[] = [];
    for (let i = 0; i < 12; i++) {
      const step = talk(w, next, 1, random, AFTERNOON, noMoods);
      next = step.chats;
      said.push(...step.said);
    }
    expect(said).toEqual([
      { speaker: "kenji", text: "Best coffee in the park.", fun: true, spot: "cafe", conversation: "cafe-1" },
      {
        speaker: "iris",
        text: "You say that every morning.",
        fun: true,
        spot: "cafe",
        conversation: "cafe-1",
      },
    ]);
  });

  it("ignores lines for a spot with no conversation, or from someone not in it", () => {
    const { chats } = untilTalking(cafe());
    expect(withLines(chats, "sofa", [{ speaker: "iris", text: "Hi." }])).toBe(chats);
    expect(withLines(chats, "cafe", [{ speaker: "leo", text: "Hi." }])).toBe(chats);
  });
});
