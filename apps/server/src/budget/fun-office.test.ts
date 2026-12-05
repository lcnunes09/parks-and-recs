import { afterEach, describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { SqliteEventLog } from "../event-log/sqlite-event-log.ts";
import { makeEvent } from "../test-support/events.ts";
import type { Writer } from "./fun-desk.ts";
import { startFunOffice, type FunOffice } from "./fun-office.ts";

const team = [
  { agentId: "builder", name: "Leo", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "reviewer", title: "Reviewer", kind: "claude-code-subagent", desk: [], seat: 5 },
];
const lines = (speakers: string[]): Writer => ({
  write: () =>
    Promise.resolve({
      lines: speakers.map((speaker) => ({ speaker, text: `Hello from ${speaker}.` })),
      usage: { input_tokens: 100, output_tokens: 20 },
      complete: true,
    }),
});
const offices: FunOffice[] = [];
afterEach(() => {
  for (const office of offices.splice(0)) office.stop();
});

function setup(writer: Writer, now = new Date(2026, 11, 5, 19, 0).getTime()) {
  const log = SqliteEventLog.open(":memory:");
  const bus = new InProcessEventBus<OfficeMessage>();
  const heard: OfficeMessage[] = [];
  bus.subscribe((message) => heard.push(message));
  const office = startFunOffice({
    key: "unused",
    dbPath: ":memory:",
    team,
    log,
    bus,
    now: () => now,
    writer,
  });
  offices.push(office);
  return { office, log, heard };
}

describe("startFunOffice", () => {
  it("names speakers by their roster name, or their title without one, and tells windows when tokens are spent", async () => {
    const { office, heard } = setup(lines(["Leo", "Reviewer"]));

    const said = await office.desk.banter({
      speakers: ["builder", "reviewer"],
      moods: ["happy", "happy"],
      place: "café",
      part: "evening",
    });

    expect(said?.map((l) => l.speaker)).toEqual(["builder", "reviewer"]);
    expect(heard).toContainEqual({ kind: "budget_changed" });
    expect(office.report()).toMatchObject({ on: true, today: { fun: 120, funTotal: 20_000 } });
  });

  it("writes evening thoughts from the history on its tick and tells every window", async () => {
    const { office, log, heard } = setup(lines(["Leo"]));
    log.append(
      makeEvent("reply_ready", { agentId: "builder", at: new Date(2026, 11, 5, 10).getTime() }),
      new Date(),
    );

    await office.tick();

    expect(heard).toContainEqual({
      kind: "office_said",
      line: { from: "builder", text: "Hello from Leo.", kind: "growth" },
    });
    expect(office.report().thoughts).toEqual([{ agentId: "builder", text: "Hello from Leo." }]);
  });
});
