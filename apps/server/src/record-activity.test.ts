import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "./bus/in-process-event-bus.ts";
import type { OfficeMessage } from "./bus/office-messages.ts";
import { SqliteEventLog } from "./event-log/sqlite-event-log.ts";
import { recordActivity } from "./record-activity.ts";
import { makeEvent, manualClock } from "./test-support/events.ts";

function setup(verdict: "record" | "hold" | "drop" | undefined) {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const heard: OfficeMessage[] = [];
  bus.subscribe((message) => heard.push(message));
  const record = recordActivity({
    log,
    bus,
    clock: manualClock(),
    ...(verdict === undefined ? {} : { gate: () => verdict }),
  });
  return { record, log, heard };
}

describe("recordActivity with a gate (new-agents-join-office)", () => {
  it("records every note when there is no gate", () => {
    const { record, log } = setup(undefined);

    expect(record(makeEvent("prompt_received"))).toBe("recorded");
    expect([...log.replay()]).toHaveLength(1);
  });

  it("records and tells the office when the gate lets the note in", () => {
    const { record, log, heard } = setup("record");

    record(makeEvent("prompt_received"));

    expect([...log.replay()]).toHaveLength(1);
    expect(heard.map((m) => m.kind)).toContain("event_recorded");
  });

  it.each(["hold", "drop"] as const)(
    "keeps a note the gate will %s out of the history and out of the office",
    (verdict) => {
      const { record, log, heard } = setup(verdict);

      // The sender's job is done either way, so it is never told to retry.
      expect(record(makeEvent("prompt_received"))).toBe("duplicate");
      expect([...log.replay()]).toHaveLength(0);
      expect(heard).toEqual([]);
    },
  );
});
