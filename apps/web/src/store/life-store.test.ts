import { describe, expect, it } from "vitest";
import { seededRandom } from "../office-model/index.ts";
import { createOfficeStore } from "./office-store.ts";
import { createLifeStore, startLifeClock, talkFactsOf, tickLife } from "./life-store.ts";

const team = [
  { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "reviewer", title: "Reviewer", kind: "claude-code-subagent", desk: [], seat: 5 },
];

function officeWith(states: Record<string, "idle" | "calling_tool" | "clocked_out">) {
  const office = createOfficeStore();
  office.getState().apply({
    type: "snapshot",
    team,
    agents: Object.entries(states).map(([agentId, state]) => ({ agentId, state })),
  });
  return office;
}

describe("life store", () => {
  it("starts with nobody, two sleeping pets and you at your desk", () => {
    const state = createLifeStore({ random: seededRandom(1) }).getState();

    expect(state.world.agents.size).toBe(0);
    expect(state.pets.map((p) => [p.name, p.plan.kind])).toEqual([
      ["Pixel", "nap"],
      ["Mochi", "nap"],
    ]);
    expect(state.ceo.plan).toEqual({ kind: "stand", place: "desk" });
  });

  it("follows the office's team on each tick, using the status rows only to read", () => {
    const office = officeWith({ builder: "calling_tool", reviewer: "idle" });
    const life = createLifeStore({ random: seededRandom(1) });
    const before = office.getState();

    tickLife(office.getState(), life, 1);

    expect([...life.getState().world.agents.keys()]).toEqual(["builder", "reviewer"]);
    expect(office.getState()).toBe(before);
  });

  it("leaves the Cloud crew out of office life: they stay at their patio desks", () => {
    const office = officeWith({ builder: "idle" });
    office.getState().apply({ type: "agent", agent: { agentId: "cloud:a1b2c3d4", state: "thinking" } });
    const life = createLifeStore({ random: seededRandom(1) });

    tickLife(office.getState(), life, 1);

    expect([...life.getState().world.agents.keys()]).toEqual(["builder", "reviewer"]);
  });

  it("Need bars: the Cloud crew's needs go down while they work, at their patio desks", () => {
    const office = officeWith({ builder: "idle" });
    office.getState().apply({ type: "agent", agent: { agentId: "cloud:a1b2c3d4", state: "thinking" } });
    const life = createLifeStore({ random: seededRandom(1) });

    tickLife(office.getState(), life, 3600);

    expect(life.getState().crew.get("cloud:a1b2c3d4")?.coffee).toBeCloseTo(0.6);
    expect(life.getState().crew.has("builder")).toBe(false);
  });

  it("walks you to a named spot, and lets the pets know you set off", () => {
    const life = createLifeStore({ random: seededRandom(1) });
    life.getState().walkToPlace("cafe", 0);
    expect(life.getState().setOff).toBe(true);

    life.getState().tick([], 0, 1, false);
    expect(life.getState().setOff).toBe(false);
    expect(life.getState().ceo.plan.kind).toBe("walk");
  });

  it("walks you to a clicked point", () => {
    const life = createLifeStore({ random: seededRandom(1) });
    life.getState().walkTo({ x: -5, z: 0 }, 0);
    for (let i = 0; i < 60; i += 1) life.getState().tick([], 0, 1, false);

    expect(life.getState().ceo.at).toEqual({ x: -5, z: 0 });
  });

  it("Lunch rush: reads the time of day from its injected clock, so agents get hungry faster at noon", () => {
    const office = officeWith({ builder: "calling_tool" });
    const at = (hour: number) => () => new Date(2026, 11, 5, hour, 15).getTime();
    const morning = createLifeStore({ random: seededRandom(1), now: at(10) });
    const noon = createLifeStore({ random: seededRandom(1), now: at(12) });

    for (const life of [morning, noon]) tickLife(office.getState(), life, 600);
    const hunger = (life: typeof noon) => life.getState().world.agents.get("builder")?.needs.hunger ?? 1;

    expect(hunger(noon)).toBeLessThan(hunger(morning));
  });

  it("Reduced motion: everyone appears where they are going, without walking across the room", () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    const life = createLifeStore({ random: seededRandom(1) });
    office.getState().setReducedMotion(true);
    life.getState().walkToPlace("park", 0);

    for (let i = 0; i < 10 * 60; i += 1) {
      tickLife(office.getState(), life, 1);
      for (const agent of life.getState().world.agents.values()) expect(agent.plan.kind).not.toBe("walk");
      expect(life.getState().ceo.plan.kind).toBe("stand");
    }
    const places = [...life.getState().world.agents.values()].map((a) => a.plan.kind);
    expect(places).toContain("spot");
  });
});

describe("startLifeClock", () => {
  function fakeClock() {
    let run: (() => void) | undefined;
    let now = 1_000_000;
    let stopped = false;
    const seconds: number[] = [];
    const stop = startLifeClock({
      every: (callback, ms) => {
        expect(ms).toBe(1000);
        run = callback;
        return () => {
          stopped = true;
        };
      },
      now: () => now,
      tick: (s) => seconds.push(s),
    });
    return {
      after(ms: number) {
        now += ms;
        run?.();
      },
      seconds,
      stop,
      stopped: () => stopped,
    };
  }

  it("ticks once a second with the real time that passed", () => {
    const clock = fakeClock();
    clock.after(1000);
    clock.after(1500);

    expect(clock.seconds).toEqual([1, 1.5]);
  });

  it("catches up at most five seconds after a hidden tab or a sleeping laptop", () => {
    const clock = fakeClock();
    clock.after(60 * 60_000);

    expect(clock.seconds).toEqual([5]);
  });

  it("does nothing if the clock went backwards, and stops when asked", () => {
    const clock = fakeClock();
    clock.after(-5000);
    clock.stop();

    expect(clock.seconds).toEqual([]);
    expect(clock.stopped()).toBe(true);
  });
});

describe("social chat from office life", () => {
  it("sends what free agents say at a spot to the chat log, as social lines", () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    const life = createLifeStore({ random: seededRandom(1), now: () => Date.UTC(2026, 11, 5, 22) });
    const cafe = (id: string, seat: number) => ({
      id,
      needs: { energy: 1, coffee: 1, hunger: 1, fun: 1, company: 1 },
      at: { x: 0, z: 0 },
      plan: { kind: "spot" as const, spot: "cafe" as const, seat, left: 900, playing: false },
    });
    life.setState({
      world: {
        wings: 0,
        agents: new Map([
          ["builder", cafe("builder", 0)],
          ["reviewer", cafe("reviewer", 1)],
        ]),
      },
    });

    for (let i = 0; i < 90; i++) tickLife(office.getState(), life, 1);

    const chat = office.getState().chat;
    expect(chat.length).toBeGreaterThan(0);
    expect(chat.every((line) => line.kind === "social" && ["builder", "reviewer"].includes(line.from))).toBe(
      true,
    );
    // Each line knows its conversation and place, so the Chat section can show them together.
    expect(chat.every((line) => line.conversation !== undefined && line.place?.startsWith("the "))).toBe(
      true,
    );
  });

  const atTheCafe = () => {
    const life = createLifeStore({ random: seededRandom(1), now: () => Date.UTC(2026, 11, 5, 22) });
    const cafe = (id: string, seat: number) => ({
      id,
      needs: { energy: 1, coffee: 1, hunger: 1, fun: 1, company: 1 },
      at: { x: 0, z: 0 },
      plan: { kind: "spot" as const, spot: "cafe" as const, seat, left: 900, playing: false },
    });
    life.setState({
      world: {
        wings: 0,
        agents: new Map([
          ["builder", cafe("builder", 0)],
          ["reviewer", cafe("reviewer", 1)],
        ]),
      },
    });
    return life;
  };

  it("A good answer: with the fun budget on, asks the office for lines and says them, marked fun tokens", async () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    office.getState().apply({ type: "budget", budget: { on: true } });
    const life = atTheCafe();
    const asks: unknown[] = [];
    const askForLines = (ask: unknown) => {
      asks.push(ask);
      return Promise.resolve([
        { speaker: "reviewer", text: "Best coffee in the park." },
        { speaker: "builder", text: "You say that every morning." },
      ]);
    };

    for (let i = 0; i < 90 && asks.length === 0; i++) tickLife(office.getState(), life, 1, askForLines);
    await Promise.resolve();
    for (let i = 0; i < 12; i++) tickLife(office.getState(), life, 1, askForLines);

    expect(asks.at(0)).toMatchObject({ spot: "café", moods: ["happy", "happy"] });
    // A model-written reply: the office gets the opening line, which was already said, to answer it.
    const opening = office.getState().chat.find((line) => line.kind === "social");
    expect(asks.at(0)).toMatchObject({ opener: opening?.text });
    const fun = office.getState().chat.filter((line) => line.fun === true);
    expect(fun.map((line) => line.text)).toEqual(["Best coffee in the park.", "You say that every morning."]);
  });

  it("No key: with the fun budget off, never asks and keeps the written lines", () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    const life = atTheCafe();
    let asked = 0;
    for (let i = 0; i < 90; i++)
      tickLife(office.getState(), life, 1, () => {
        asked += 1;
        return Promise.resolve(undefined);
      });
    expect(asked).toBe(0);
    expect(office.getState().chat.length).toBeGreaterThan(0);
  });

  it("The call fails: the written lines carry on", async () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    office.getState().apply({ type: "budget", budget: { on: true } });
    const life = atTheCafe();
    for (let i = 0; i < 90; i++) tickLife(office.getState(), life, 1, () => Promise.resolve(undefined));
    await Promise.resolve();
    expect(office.getState().chat.some((line) => line.fun === true)).toBe(false);
    expect(office.getState().chat.length).toBeGreaterThan(1);
  });
});

describe("talk facts", () => {
  const NOON = new Date(2026, 11, 5, 12, 0).getTime();
  const rows = [
    { agentId: "leo", title: "Builder", member: { name: "Leo", title: "Builder" } },
    { agentId: "priya", title: "Reviewer", member: { name: "Priya", title: "Reviewer" } },
  ];
  const work = (at: number, from: string, text: string, to?: string) => ({
    at,
    from,
    text,
    kind: "work" as const,
    ...(to ? { to } : {}),
  });

  it("gives names and jobs as the Team list shows them", () => {
    const facts = talkFactsOf(rows, [], NOON);
    expect(facts.names?.get("priya")).toBe("Priya");
    expect(facts.jobs?.get("leo")).toBe("Builder");
  });

  it("knows today's hand-offs, but not yesterday's, from the chat's work lines", () => {
    const yesterday = NOON - 24 * 3600_000;
    const facts = talkFactsOf(
      rows,
      [
        work(NOON - 60_000, "leo", "Over to you, Priya", "priya"),
        work(yesterday, "priya", "Over to you, Leo", "leo"),
      ],
      NOON,
    );
    expect([...(facts.handoffs ?? [])]).toEqual(["leo>priya"]);
  });

  it("calls a day with lots of work busy, and one with almost none quiet", () => {
    const many = Array.from({ length: 30 }, (_, i) => work(NOON - i * 1000, "leo", "I have a reply for you"));
    expect(talkFactsOf(rows, many, NOON).day).toBe("busy");
    expect(talkFactsOf(rows, [], NOON).day).toBe("quiet");
    expect(talkFactsOf(rows, many.slice(0, 10), NOON).day).toBeUndefined();
  });
});
