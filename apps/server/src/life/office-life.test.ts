import { afterEach, describe, expect, it } from "vitest";
import { seatTeam, teamFrom, tickOf, type LifeView } from "@parks-and-recs/core";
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

function officeAt(start: number, events = [makeEvent("session_started", { at: start - 60_000 })]) {
  const log = SqliteEventLog.open(":memory:");
  for (const event of events) log.append(event, new Date(start));
  const bus = new InProcessEventBus<OfficeMessage>();
  const time = fakeTime(start);
  const heard: LifeView[] = [];
  bus.subscribe((message) => {
    if (message.kind === "life_lived") heard.push(message.life);
  });
  const life = startOfficeLife({
    log,
    roster: testRoster,
    team,
    bus,
    now: time.now,
    later: time.later,
    officeSeed: "office",
  });
  running.push(life);
  return { life, bus, time, heard };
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
