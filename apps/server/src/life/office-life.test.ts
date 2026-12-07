import { afterEach, describe, expect, it, vi } from "vitest";
import { seatTeam, teamFrom, tickOf, type LifeView, type SaidLine } from "@parks-and-recs/core";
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

function officeAt(
  start: number,
  events = [makeEvent("session_started", { at: start - 60_000 })],
  banter?: Banter,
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
    officeSeed: "office",
    ...(banter !== undefined ? { fun: { banter } } : {}),
  });
  running.push(life);
  return { life, bus, time, heard, said, invites };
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

  it("hears an agent's status change and lives it from that second", () => {
    const { life, bus, time } = officeAt(T0);
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "calling_tool" } });
    time.moveTo(T0 + 1_000);

    expect(life.frame().states.get("builder")).toBe("calling_tool");
  });

  it("Every screen follows: hears Pixel's switch and lives it from that second (needs-you-alert)", () => {
    const { life, bus, time } = officeAt(T0);
    expect(life.frame().pixelAlert).toBe(true);
    bus.publish({
      kind: "alerts_changed",
      alerts: { lantern: true, pixel: false, jumpKey: true, tabCount: true },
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
    const { life, bus, time, heard } = officeAt(T0);
    life.stop();
    bus.publish({ kind: "agent_changed", agent: { agentId: "builder", state: "calling_tool" } });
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

  it("a meeting whose lines never come ends quietly", async () => {
    const banter = vi.fn<Banter>(() => Promise.resolve(undefined));
    const { time, said } = officeAt(T0, undefined, banter);

    await live(time, T0, 4 * 3_600);

    expect(banter).toHaveBeenCalled();
    expect(said).toEqual([]);
  }, 60_000);

  it("without the fun budget, nobody meets to talk and nothing is asked", async () => {
    const { time, said } = officeAt(T0);

    await live(time, T0, 3_600);

    expect(said).toEqual([]);
  }, 60_000);
});
