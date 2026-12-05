import { describe, expect, it } from "vitest";
import { seededRandom } from "../random.ts";
import { chooseExchange, fill, NO_MEMORY, remember, type PairFacts } from "./choose-exchange.ts";
import type { Exchange } from "./exchanges.ts";

const facts = (over: Partial<PairFacts> = {}): PairFacts => ({
  spot: "cafe",
  part: "afternoon",
  moods: new Map(),
  jobs: new Map(),
  handoffs: new Set(),
  ...over,
});

const ex = (id: string, when: Exchange["when"]): Exchange => ({ id, when, lines: ["Hi.", "Hello."] });

describe("choosing an exchange", () => {
  it("picks only exchanges whose every condition fits the speakers", () => {
    const list = [
      ex("park", { spot: "park" }),
      ex("cafe", { spot: "cafe" }),
      ex("hungry", { mood: "hungry" }),
    ];
    const random = seededRandom(1);
    for (let i = 0; i < 20; i++)
      expect(chooseExchange(list, [["iris", "sam"]], facts(), NO_MEMORY, 900, random)?.exchange.id).toBe(
        "cafe",
      );
  });

  it("reads the mood and job of speaker A, and a hand-off from A to B", () => {
    const list = [ex("thanks", { handoff: true })];
    const at = facts({ handoffs: new Set(["leo>priya"]) });

    expect(chooseExchange(list, [["priya", "leo"]], at, NO_MEMORY, 900, seededRandom(1))).toBeUndefined();
    expect(chooseExchange(list, [["leo", "priya"]], at, NO_MEMORY, 900, seededRandom(1))).toMatchObject({
      a: "leo",
      b: "priya",
    });
  });

  it("skips anything said in the last hour, and stays quiet rather than repeat", () => {
    const list = [ex("one", {})];
    const memory = remember(NO_MEMORY, "one", 900);

    expect(chooseExchange(list, [["a", "b"]], facts(), memory, 959, seededRandom(1))).toBeUndefined();
    expect(chooseExchange(list, [["a", "b"]], facts(), memory, 960, seededRandom(1))?.exchange.id).toBe(
      "one",
    );
  });

  it("uses every fitting exchange once before any comes round again", () => {
    const list = ["a", "b", "c"].map((id) => ex(id, {}));
    const random = seededRandom(3);
    let memory = NO_MEMORY;
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      const minute = 600 + i * 61; // more than an hour apart, so only the round stops repeats
      const chosen = chooseExchange(list, [["x", "y"]], facts(), memory, minute, random);
      if (!chosen) throw new Error("nothing chosen");
      seen.push(chosen.exchange.id);
      expect(chosen.newRound).toBe(false);
      memory = remember(memory, chosen.exchange.id, minute, chosen.newRound);
    }
    expect([...seen].sort()).toEqual(["a", "b", "c"]);
    const fourth = chooseExchange(list, [["x", "y"]], facts(), memory, 900, random);
    expect(fourth?.newRound).toBe(true);
    if (fourth)
      expect(remember(memory, fourth.exchange.id, 900, true).round).toEqual(new Set([fourth.exchange.id]));
  });

  it("an hour wraps round midnight", () => {
    const memory = remember(NO_MEMORY, "one", 23 * 60 + 50);
    expect(
      chooseExchange([ex("one", {})], [["a", "b"]], facts(), memory, 10, seededRandom(1)),
    ).toBeUndefined();
  });

  it("fills in the speakers' names", () => {
    const names = new Map([
      ["leo", "Leo"],
      ["priya", "Priya"],
    ]);
    expect(fill("Thanks, {b}. From {a}.", "leo", "priya", names)).toBe("Thanks, Priya. From Leo.");
    expect(fill("Hi {b}", "leo", "nobody", names)).toBe("Hi nobody");
  });
});
