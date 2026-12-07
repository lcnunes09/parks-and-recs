import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { makeEvent } from "../test-support/events.ts";
import { WorkTokens } from "./work-tokens.ts";

const usage = (input: number) => ({
  part: "main",
  models: { "claude-sonnet-5-5": { input, cacheWrite: 0, cacheRead: 0, output: 0 } },
});
const DAY = "2026-12-04";
const turn = (input: number, at = Date.parse("2026-12-04T10:00:00-07:00")) =>
  makeEvent("reply_ready", { agentId: "builder", sessionId: "s1", usage: usage(input), at });

/** A timer the test fires by hand. */
function manualLater() {
  const waiting: Array<() => void> = [];
  return {
    later: (run: () => void) => {
      waiting.push(run);
      return () => undefined;
    },
    fire: () => {
      for (const run of waiting.splice(0)) run();
    },
    pending: () => waiting.length,
  };
}

function setup(day = DAY) {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const seen: OfficeMessage[] = [];
  bus.subscribe((message) => seen.push(message));
  const timer = manualLater();
  let today = day;
  const work = new WorkTokens({ log, bus, today: () => today, later: timer.later });
  return {
    log,
    bus,
    work,
    timer,
    changes: () => seen.filter((m) => m.kind === "work_changed").length,
    setToday: (d: string) => {
      today = d;
    },
  };
}

describe("WorkTokens (spec: Work tokens per agent, per day)", () => {
  it("rebuilds today's figures from the history on start (The office restarts)", () => {
    const { log, work } = setup();
    log.append(turn(10_000), new Date());
    log.append(turn(25_000), new Date());
    work.start();
    expect(work.view().agents.builder?.today).toBe(25_000);
  });

  it("follows new notes and tells windows at most once a second", () => {
    const { bus, work, timer, changes } = setup();
    work.start();
    bus.publish({ kind: "event_recorded", event: turn(1_000) });
    bus.publish({ kind: "event_recorded", event: turn(3_000) });
    expect(changes()).toBe(0);
    expect(timer.pending()).toBe(1);
    timer.fire();
    expect(changes()).toBe(1);
    expect(work.view().agents.builder?.today).toBe(3_000);
  });

  it("does not wake windows for notes without counts", () => {
    const { bus, work, timer } = setup();
    work.start();
    bus.publish({ kind: "event_recorded", event: makeEvent("tool_started") });
    expect(timer.pending()).toBe(0);
  });

  it("tells windows when a new day starts, so today goes back to 0", () => {
    const { log, work, changes, setToday } = setup();
    log.append(turn(5), new Date());
    work.start();
    work.tick();
    expect(changes()).toBe(0);
    setToday("2026-12-05");
    work.tick();
    expect(changes()).toBe(1);
    expect(work.view().agents.builder?.today).toBe(0);
  });

  it("stops following notes when stopped", () => {
    const { bus, work, timer } = setup();
    work.start();
    work.stop();
    bus.publish({ kind: "event_recorded", event: turn(1) });
    expect(timer.pending()).toBe(0);
  });
});
