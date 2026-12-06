import { describe, expect, it } from "vitest";
import { seededRandom } from "../office-model/index.ts";
import { createOfficeStore } from "./office-store.ts";
import { createLifeStore, meetTeam, startLifeClock, tickLife, type BanterAsk } from "./life-store.ts";
import { speaking } from "../office-model/index.ts";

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

  it("meets the team as soon as the office names it, before the first tick, so a card opened at once shows needs", () => {
    const office = officeWith({ builder: "calling_tool", reviewer: "idle" });
    // No time passes and nothing is chosen: meeting never draws a random number.
    const life = createLifeStore({
      random: () => {
        throw new Error("meeting the team must not use chance");
      },
    });

    meetTeam(office.getState(), life);

    const agents = life.getState().world.agents;
    expect([...agents.keys()]).toEqual(["builder", "reviewer"]);
    expect(agents.get("builder")?.plan).toEqual({ kind: "desk", rest: undefined });
  });

  it("leaves everyone it already knows where they are when it meets the team again", () => {
    const office = officeWith({ builder: "calling_tool", reviewer: "idle" });
    const life = createLifeStore({ random: seededRandom(1) });
    for (let i = 0; i < 30; i++) tickLife(office.getState(), life, 1);
    const before = life.getState().world;

    meetTeam(office.getState(), life);

    expect(life.getState().world).toBe(before);
  });

  it("A thread on your phone: a teammate working in the cloud lives in the building like everyone else", () => {
    const office = officeWith({ builder: "idle" });
    office
      .getState()
      .apply({ type: "agent", agent: { agentId: "builder", state: "thinking", runsIn: "cloud" } });
    const life = createLifeStore({ random: seededRandom(1) });

    tickLife(office.getState(), life, 1);

    expect([...life.getState().world.agents.keys()]).toEqual(["builder", "reviewer"]);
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

describe("the chat from office life (chat-without-scripts)", () => {
  const atTheCafe = () => {
    const life = createLifeStore({
      random: seededRandom(1),
      now: () => new Date(2026, 11, 5, 22, 34).getTime(),
    });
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

  it("A log of office life: clocking out goes to the chat as a life line, at 0 tokens", () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    office.getState().setReducedMotion(true);
    const life = createLifeStore({ random: seededRandom(1) });
    tickLife(office.getState(), life, 1);
    office.getState().apply({ type: "agent", agent: { agentId: "builder", state: "clocked_out" } });

    tickLife(office.getState(), life, 1);

    expect(office.getState().chat).toEqual([
      expect.objectContaining({ from: "builder", text: "Builder clocked out", kind: "life" }),
    ]);
  });

  it("No fun budget: two free agents at the café never meet to talk, nobody is asked, and nothing is said", () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    const life = atTheCafe();
    let asked = 0;
    for (let i = 0; i < 120; i++)
      tickLife(office.getState(), life, 1, () => {
        asked += 1;
        return Promise.resolve(undefined);
      });

    expect(asked).toBe(0);
    expect(office.getState().chat.filter((line) => line.kind === "social")).toEqual([]);
    expect(life.getState().chats.running.size).toBe(0);
  });

  it("A good answer: asks the office for every line (no opener, no time of day) and says them, marked fun tokens", async () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    office.getState().apply({ type: "budget", budget: { on: true } });
    const life = atTheCafe();
    const asks: BanterAsk[] = [];
    const askForLines = (ask: BanterAsk) => {
      asks.push(ask);
      return Promise.resolve([
        { speaker: "reviewer", text: "Late one tonight." },
        { speaker: "builder", text: "The stars are out, at least." },
      ]);
    };

    for (let i = 0; i < 90 && asks.length === 0; i++) tickLife(office.getState(), life, 1, askForLines);
    await Promise.resolve();
    for (let i = 0; i < 12; i++) tickLife(office.getState(), life, 1, askForLines);

    expect(asks).toHaveLength(1);
    // Only the place, who and their moods: no opening line and no time of day (the office reads its own clock).
    expect(Object.keys(asks[0] ?? {}).sort()).toEqual(["moods", "speakers", "spot"]);
    expect(asks[0]).toMatchObject({ spot: "café", moods: ["happy", "happy"] });
    const social = office.getState().chat.filter((line) => line.kind === "social");
    expect(social.map((line) => line.text)).toEqual(["Late one tonight.", "The stars are out, at least."]);
    expect(social.every((line) => line.fun === true && line.place === "the café")).toBe(true);
  });

  it("The call fails: the meeting ends quietly, with no line and no bubble", async () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    office.getState().apply({ type: "budget", budget: { on: true } });
    const life = atTheCafe();
    let asked = 0;
    const none = () => {
      asked += 1;
      return Promise.resolve(undefined);
    };
    for (let i = 0; i < 90 && asked === 0; i++) tickLife(office.getState(), life, 1, none);
    await Promise.resolve();
    for (let i = 0; i < 15; i++) {
      tickLife(office.getState(), life, 1, none);
      expect(speaking(life.getState().chats).size).toBe(0);
    }

    expect(asked).toBe(1);
    expect(office.getState().chat.filter((line) => line.kind === "social")).toEqual([]);
    expect(life.getState().chats.running.size).toBe(0);
  });

  it("Ping-pong?: a teammate setting off to join one at a spot is an invite, its words from the model, paid by the inviter", async () => {
    const office = officeWith({ builder: "idle", reviewer: "idle" });
    office.getState().apply({ type: "budget", budget: { on: true } });
    const life = createLifeStore({ random: seededRandom(1) });
    tickLife(office.getState(), life, 1);
    const reviewer = life.getState().world.agents.get("reviewer");
    if (reviewer === undefined) throw new Error("no reviewer");
    const host = {
      ...reviewer,
      plan: { kind: "spot" as const, spot: "cafe" as const, seat: 0, left: 9999, playing: false },
    };
    const builder = life.getState().world.agents.get("builder");
    if (builder === undefined) throw new Error("no builder");
    life.setState({
      world: {
        ...life.getState().world,
        agents: new Map([
          ["builder", builder],
          ["reviewer", host],
        ]),
      },
    });
    // Leo sets off to the café on the next tick: life chose it, the model only says the words.
    const before = life.getState().world;
    life.setState({
      world: {
        ...before,
        agents: new Map(before.agents).set("builder", {
          ...builder,
          plan: { kind: "desk", rest: 0 },
          needs: { ...builder.needs, coffee: 0 },
        }),
      },
    });
    const asks: BanterAsk[] = [];
    const askForLines = (ask: BanterAsk) => {
      asks.push(ask);
      return Promise.resolve(
        ask.invite === true ? [{ speaker: "reviewer", text: "Coffee? I saved you a seat." }] : undefined,
      );
    };

    for (let i = 0; i < 60 && !asks.some((ask) => ask.invite === true); i++)
      tickLife(office.getState(), life, 1, askForLines);
    await Promise.resolve();
    await Promise.resolve();

    expect(asks.find((ask) => ask.invite === true)).toMatchObject({
      spot: "café",
      speakers: ["reviewer", "builder"],
      invite: true,
    });
    expect(office.getState().chat).toContainEqual(
      expect.objectContaining({
        from: "reviewer",
        to: "builder",
        text: "Coffee? I saved you a seat.",
        kind: "social",
        fun: true,
      }),
    );
    expect(speaking(life.getState().chats).get("reviewer")).toBe("Coffee? I saved you a seat.");
  });
});
