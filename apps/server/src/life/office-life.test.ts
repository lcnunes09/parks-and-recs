import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type ChatLine,
  ALERTS_ON,
  seatTeam,
  teamFrom,
  tickOf,
  type AgentEvent,
  type LifeView,
  type SaidLine,
} from "@parks-and-recs/core";
import type { BanterRequest } from "../budget/fun-desk.ts";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { makeEvent, testRoster, T0 } from "../test-support/events.ts";
import { fakeTime } from "../test-support/fake-time.ts";
import { startOfficeLife, type OfficeLife } from "./office-life.ts";

const team = seatTeam(
  teamFrom(testRoster.agents(), () => undefined),
  new Map(),
).team;

const running: OfficeLife[] = [];
afterEach(() => {
  for (const life of running.splice(0)) life.stop();
});

type Banter = (request: BanterRequest) => Promise<readonly SaidLine[] | undefined>;
type WishPort = NonNullable<Parameters<typeof startOfficeLife>[0]["wishes"]>;

/** A stand-in for free-time choices whose answer is always the same floor activity. */
function floorWishes(on = true) {
  const wanted = vi.fn<WishPort["wanted"]>((request) =>
    Promise.resolve({
      agent: request.agent,
      plan: {
        kind: "floor" as const,
        at: { x: 3.5, z: 2 },
        pose: "stand" as const,
        bubble: "Stretching my legs",
        label: "Stretching my legs",
        category: "other" as const,
        treatment: "as_written" as const,
        isNew: true,
      },
    }),
  );
  return { port: { on: () => on, wanted } satisfies WishPort, wanted };
}

function officeAt(
  start: number,
  events = [makeEvent("session_started", { at: start - 60_000 })],
  banter?: Banter,
  officeSeed = "office",
  canTalk?: () => boolean,
  wishes?: WishPort,
) {
  const log = SqliteEventLog.open(":memory:");
  for (const event of events) log.append(event, new Date(start));
  const bus = new InProcessEventBus<OfficeMessage>();
  const time = fakeTime(start);
  const heard: LifeView[] = [];
  const said: string[] = [];
  const invites: string[] = [];
  bus.subscribe((message) => {
    if (message.kind === "life_lived") {
      heard.push(message.life);
      said.push(...message.said.map((line) => line.text));
    }
    if (message.kind === "invite_said") invites.push(message.line.text);
  });
  const life = startOfficeLife({
    log,
    roster: testRoster,
    team,
    bus,
    now: time.now,
    later: time.later,
    officeSeed,
    computer: "Ahsoka",
    ...(banter !== undefined ? { fun: { banter } } : {}),
    ...(canTalk !== undefined ? { canTalk } : {}),
    ...(wishes !== undefined ? { wishes } : {}),
  });
  running.push(life);
  /** A new work note, recorded the way the office records one (from this computer, or another through the relay). */
  const hear = (event: AgentEvent) => {
    log.append(event, new Date(time.now()));
    bus.publish({ kind: "event_recorded", event });
  };
  return { life, bus, time, heard, said, invites, hear };
}

const builderOf = (view: LifeView) => view.agents.find((agent) => agent.id === "builder");

describe("startOfficeLife", () => {
  it("tells every window each second of the office's life", () => {
    const { time, heard } = officeAt(T0);

    time.moveTo(T0 + 1_000);
    time.moveTo(T0 + 2_000);

    expect(heard.map((view) => view.tick)).toEqual([tickOf(T0) + 1, tickOf(T0) + 2]);
  });

  it("shows the whole team in the room from the start", () => {
    const { life } = officeAt(T0);

    expect(life.view().agents.map((agent) => agent.id)).toEqual(["builder", "reviewer"]);
    expect(life.view().tick).toBe(tickOf(T0));
  });

  it("After an update: picks up today's work from the office's record, so a busy agent is still busy", () => {
    // Builder started a long tool run ten minutes before the restart: still at the desk, working.
    const { life } = officeAt(T0, [makeEvent("tool_started", { at: T0 - 600_000 })]);

    expect(builderOf(life.view())?.plan).toMatchObject({ kind: "desk", rest: undefined });
  });

  it("hears a new work note and lives its status from the moment the note says it happened", () => {
    const { life, time, hear } = officeAt(T0);
    hear(makeEvent("tool_started", { at: T0 + 300 }));
    time.moveTo(T0 + 1_000);

    expect(life.frame().states.get("builder")).toBe("calling_tool");
  });

  it("Every screen follows: hears Pixel's switch and lives it from that second (needs-you-alert)", () => {
    const { life, bus, time } = officeAt(T0);
    expect(life.frame().pixelAlert).toBe(true);
    bus.publish({
      kind: "alerts_changed",
      alerts: { ...ALERTS_ON, pixel: false },
    });
    time.moveTo(T0 + 1_000);

    expect(life.frame().pixelAlert).toBe(false);
  });

  it("You walk: sets you off from this second", () => {
    const { life, time } = officeAt(T0);
    life.walk({ place: "cafe" });
    time.moveTo(T0 + 1_000);

    expect(life.view().ceo.plan).toMatchObject({ kind: "walk", place: "cafe" });
  });

  it("stops ticking and listening once stopped", () => {
    const { life, time, heard, hear } = officeAt(T0);
    life.stop();
    hear(makeEvent("tool_started", { at: T0 + 300 }));
    time.moveTo(T0 + 5_000);

    expect(heard).toEqual([]);
    expect(life.frame().states.get("builder")).toBe("idle");
  });
});

describe("the office asks the fun desk itself", () => {
  /** Lives `seconds` of office life, one second at a time, letting each answer from the desk arrive. */
  async function live(time: ReturnType<typeof fakeTime>, from: number, seconds: number) {
    for (let s = 1; s <= seconds; s += 1) {
      time.moveTo(from + s * 1_000);
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  it("when two people meet, it asks for their lines and they say them, marked fun tokens", async () => {
    const banter = vi.fn<Banter>((request) =>
      Promise.resolve(request.speakers.map((speaker, i) => ({ speaker, text: `Line ${String(i + 1)}` }))),
    );
    const { time, said } = officeAt(T0, undefined, banter);

    await live(time, T0, 4 * 3_600);

    const meetings = banter.mock.calls.filter(([request]) => request.invite !== true);
    expect(meetings.length).toBeGreaterThan(0);
    const [request] = meetings[0] ?? [];
    expect(request?.speakers).toHaveLength(2);
    expect(request?.moods).toHaveLength(2);
    expect(request?.place).not.toMatch(/^the /);
    expect(said).toContain("Line 1");
    expect(said).toContain("Line 2");
  }, 60_000);

  it("asks free-time choices shortly before a break, with the facts of the room, and shows what comes back", async () => {
    const { port, wanted } = floorWishes();
    const { time, heard } = officeAt(T0, undefined, undefined, "office", undefined, port);

    await live(time, T0, 15 * 60);

    const first = wanted.mock.calls.at(0)?.at(0);
    expect(first).toMatchObject({ agent: expect.stringMatching(/builder|reviewer/) as string });
    expect(first?.free.map((mate) => mate.id)).toHaveLength(1);
    expect(first?.at).toEqual(expect.objectContaining({ x: expect.any(Number) as number }));
    const doing = heard.find((view) => view.agents.some((agent) => agent.plan.kind === "doing"));
    expect(doing?.speaking).toContainEqual({
      speaker: expect.any(String) as string,
      text: "Stretching my legs",
    });
  }, 60_000);

  it("asks once for each break, not every second", async () => {
    const { port, wanted } = floorWishes();
    const { time } = officeAt(T0, undefined, undefined, "office", undefined, port);

    await live(time, T0, 120);

    // Two agents, each close to choosing a break a few times in two minutes at most.
    expect(wanted.mock.calls.length).toBeGreaterThan(0);
    expect(wanted.mock.calls.length).toBeLessThanOrEqual(8);
  }, 60_000);

  it("asks nothing while free-time choices are off", async () => {
    const { port, wanted } = floorWishes(false);
    const { time } = officeAt(T0, undefined, undefined, "office", undefined, port);

    await live(time, T0, 15 * 60);

    expect(wanted).not.toHaveBeenCalled();
  }, 60_000);

  it("when free-time choices go off, tells life so every bubble clears at once", async () => {
    let on = true;
    const { port } = floorWishes();
    const { time, heard } = officeAt(T0, undefined, undefined, "office", undefined, {
      on: () => on,
      wanted: port.wanted,
    });

    await live(time, T0, 15 * 60);
    expect(heard.some((view) => view.speaking.some((s) => s.text === "Stretching my legs"))).toBe(true);
    on = false;
    heard.length = 0;
    await live(time, T0 + 15 * 60_000, 3);

    expect(heard.at(-1)?.speaking.some((s) => s.text === "Stretching my legs")).toBe(false);
    expect(heard.at(-1)?.agents.some((agent) => agent.plan.kind === "doing")).toBe(false);
  }, 120_000);

  it("never asks about someone who is working", async () => {
    const { port, wanted } = floorWishes();
    const { time } = officeAt(
      T0,
      [makeEvent("tool_started", { at: T0 - 600_000 })],
      undefined,
      "office",
      undefined,
      port,
    );

    await live(time, T0, 15 * 60);

    expect(wanted.mock.calls.every(([request]) => request.agent !== "builder")).toBe(true);
  }, 60_000);

  it("an invite: asks for the inviter's one line, shows it, and tells the chat", async () => {
    const banter = vi.fn<Banter>((request) =>
      Promise.resolve(
        request.invite === true ? [{ speaker: request.speakers[0] ?? "", text: "Join me?" }] : undefined,
      ),
    );
    const { time, invites } = officeAt(T0, undefined, banter);

    await live(time, T0, 4 * 3_600);

    const asked = banter.mock.calls.filter(([request]) => request.invite === true);
    expect(asked.length).toBeGreaterThan(0);
    expect(invites).toContain("Join me?");
  }, 60_000);

  it("an invite written on this computer reaches the chat marked local, not as fun tokens", async () => {
    const banter = vi.fn<Banter>((request) =>
      Promise.resolve(
        request.invite === true
          ? [{ speaker: request.speakers[0] ?? "", text: "Join me?", source: "local" as const }]
          : undefined,
      ),
    );
    const { time, bus } = officeAt(T0, undefined, banter);
    const lines: ChatLine[] = [];
    bus.subscribe((message) => {
      if (message.kind === "invite_said") lines.push(message.line);
    });

    await live(time, T0, 4 * 3_600);

    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0]).toMatchObject({ text: "Join me?", local: true });
    expect(lines[0]).not.toHaveProperty("fun");
  }, 60_000);

  it("a meeting whose lines never come ends quietly", async () => {
    const banter = vi.fn<Banter>(() => Promise.resolve(undefined));
    const { time, said } = officeAt(T0, undefined, banter);

    await live(time, T0, 4 * 3_600);

    expect(banter).toHaveBeenCalled();
    expect(said).toEqual([]);
  }, 60_000);

  it("with a fun desk but nothing able to write (no paid key, Local fun off), nobody meets to talk", async () => {
    const banter = vi.fn(() => Promise.resolve(undefined));
    const { time } = officeAt(T0, undefined, banter, "office", () => false);

    await live(time, T0, 3_600);

    expect(banter).not.toHaveBeenCalled();
  }, 60_000);

  it("without the fun budget, nobody meets to talk and nothing is asked", async () => {
    const { time, said } = officeAt(T0);

    await live(time, T0, 3_600);

    expect(said).toEqual([]);
  }, 60_000);
});

describe("the browser tests' held time of day", () => {
  it("moves work notes into the held day, so a note from the real now counts at the held now", () => {
    const realNow = T0 + 5 * 3_600_000;
    const log = SqliteEventLog.open(":memory:");
    log.append(makeEvent("tool_started", { at: realNow - 1_000 }), new Date(realNow));
    const time = fakeTime(T0);
    const life = startOfficeLife({
      log,
      roster: testRoster,
      team,
      bus: new InProcessEventBus<OfficeMessage>(),
      now: time.now,
      later: time.later,
      officeSeed: "office",
      computer: "Ahsoka",
      shiftMs: T0 - realNow,
    });
    running.push(life);

    expect(life.frame().states.get("builder")).toBe("calling_tool");
  });
});

describe("the same day on every computer (continuous-office)", () => {
  const secondsLater = (office: ReturnType<typeof officeAt>, from: number, seconds: number) => {
    for (let s = 1; s <= seconds; s += 1) office.time.moveTo(from + s * 1_000);
  };

  it("Two computers: the same notes, heard at different times and in a different order, give the same office", () => {
    const work = [
      makeEvent("prompt_received", { at: T0 + 2_000 }),
      makeEvent("tool_started", { at: T0 + 3_000, agentId: "reviewer" }),
      makeEvent("tool_finished", { at: T0 + 9_000, agentId: "reviewer" }),
    ];
    const ahsoka = officeAt(T0);
    const beskar = officeAt(T0);
    for (let s = 1; s <= 90; s += 1) {
      const at = T0 + s * 1_000;
      ahsoka.time.moveTo(at);
      beskar.time.moveTo(at);
      // Ahsoka hears each note as it happens; Beskar gets them all from the relay 20 seconds late, newest first.
      for (const event of work) if (Date.parse(event.occurredAt) === at - 1_000) ahsoka.hear(event);
      if (s === 30) for (const event of [...work].reverse()) beskar.hear(event);
    }

    expect(beskar.life.frame()).toEqual(ahsoka.life.frame());
  });

  it("Back from sleep: a computer that wakes later shows the same moment as one that ran all along", () => {
    const awake = officeAt(T0);
    const work = [
      makeEvent("prompt_received", { at: T0 + 2_000 }),
      makeEvent("tool_started", { at: T0 + 4_000 }),
    ];
    awake.time.moveTo(T0 + 1_000);
    for (const event of work) awake.hear(event);
    secondsLater(awake, T0 + 1_000, 179);

    const woke = officeAt(T0 + 180_000, [makeEvent("session_started", { at: T0 - 60_000 }), ...work]);

    expect(woke.life.frame()).toEqual(awake.life.frame());
  });

  it("a late note from before today still changes how today started", () => {
    const lastNight = new Date(T0).setHours(0, 0, 0, 0) - 3_600_000;
    const office = officeAt(T0, []);
    office.time.moveTo(T0 + 1_000);
    office.hear(makeEvent("tool_started", { at: lastNight }));
    office.time.moveTo(T0 + 2_000);
    const restarted = officeAt(T0 + 2_000, [makeEvent("tool_started", { at: lastNight })]);

    expect(office.life.frame()).toEqual(restarted.life.frame());
  });

  it("a quiet spell ends on the same 15-second beat everywhere, without any new note", () => {
    const office = officeAt(T0);
    office.time.moveTo(T0 + 1_000);
    office.hear(makeEvent("prompt_received", { at: T0 + 500 }));
    secondsLater(office, T0 + 1_000, 299);
    const restarted = officeAt(T0 + 300_000, [
      makeEvent("session_started", { at: T0 - 60_000 }),
      makeEvent("prompt_received", { at: T0 + 500 }),
    ]);

    expect(restarted.life.frame()).toEqual(office.life.frame());
  });
});
