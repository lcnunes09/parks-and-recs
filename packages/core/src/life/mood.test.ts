import { describe, expect, it } from "vitest";
import { FULL, type Needs } from "./needs.ts";
import { MOODS, moodOf, moodWord } from "./mood.ts";
import type { AgentLife } from "./step.ts";

const life = (needs: Partial<Needs> = {}, extra: Partial<AgentLife> = {}): AgentLife => ({
  id: "builder",
  needs: { ...FULL, ...needs },
  at: { x: 0, z: 0 },
  plan: { kind: "desk", rest: 30 },
  ...extra,
});

describe("moodOf", () => {
  it("Worried while waiting: an agent waiting for you is worried, whatever its needs", () => {
    expect(moodOf("blocked", life({ energy: 0 }))).toBe("worried");
  });

  it("is focused while working or thinking", () => {
    expect(moodOf("calling_tool", life())).toBe("focused");
    expect(moodOf("thinking", life({ hunger: 0 }))).toBe("focused");
  });

  it("is proud when it has an answer for you", () => {
    expect(moodOf("replied", life({ fun: 0 }))).toBe("proud");
  });

  it("Tired when energy is low: a free agent with low energy and fine needs is tired", () => {
    expect(moodOf("idle", life({ energy: 0.2 }))).toBe("tired");
  });

  it("picks tired, then hungry, then bored when several needs are low", () => {
    expect(moodOf("idle", life({ energy: 0.2, hunger: 0.2, fun: 0.2 }))).toBe("tired");
    expect(moodOf("idle", life({ hunger: 0.2, fun: 0.2 }))).toBe("hungry");
    expect(moodOf("done", life({ fun: 0.2 }))).toBe("bored");
  });

  it("is happy otherwise", () => {
    expect(moodOf("idle", life({ coffee: 0.5 }))).toBe("happy");
  });

  it("Happy at play: playing ping-pong or eating lunch is always happy", () => {
    const playing = life(
      { energy: 0, fun: 0 },
      { plan: { kind: "spot", spot: "games", seat: 0, left: 60, playing: true } },
    );
    const eating = life({ hunger: 0 }, { food: "ramen" });

    expect(moodOf("idle", playing)).toBe("happy");
    expect(moodOf("idle", eating)).toBe("happy");
  });

  it("falls back to the status alone without office life", () => {
    expect(moodOf("blocked", undefined)).toBe("worried");
    expect(moodOf("idle", undefined)).toBe("happy");
  });

  it("has a word for every mood", () => {
    expect(MOODS.map(moodWord)).toEqual(["Worried", "Focused", "Proud", "Tired", "Hungry", "Bored", "Happy"]);
  });
});
