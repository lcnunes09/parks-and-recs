import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import {
  applyEvent,
  emptyEngineState,
  REPLY_GRACE_MS,
  waitingFrom,
  WAIT_FOR_OWNER_MS,
  withSeatClosures,
  agentStatesFrom,
  type Clock,
  type EngineState,
  type Roster,
} from "./index.ts";
import { ARCHIVE_AFTER_MS } from "../work/index.ts";

/**
 * free-seat-when-turn-ends: a seat is held only by a thread that still needs it. One builder and no extras keeps
 * every picture to a single seat, so "who waits" is easy to read.
 */

const T0 = Date.parse("2026-12-20T10:00:00-07:00");
const SECOND = 1_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const oneSeat: Roster = {
  agents: () => [
    { id: "generalist", scheduled: false, kind: "main-session" },
    { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  ],
  maxExtras: () => 0,
};
const withExtras = (max: number): Roster => ({ ...oneSeat, maxExtras: () => max });

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `seat-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    runsIn: "cloud",
    ...extra,
  };
}
const builder = (id: string, at: number, extra: Partial<AgentEvent> = {}) =>
  note(id, "prompt_received", at, { sessionName: `Builder: ${id}`, ...extra });
const report = (id: string, at: number, extra: Partial<AgentEvent> = {}) =>
  note(id, "reply_ready", at, extra);

function engineOf(events: AgentEvent[]): EngineState {
  let engine = emptyEngineState();
  // In the order given: that is the order the notes reached the office, which may differ from when they were made.
  for (const event of events) engine = applyEvent(engine, event);
  return engine;
}
const waiting = (events: AgentEvent[], now: number, roster: Roster = oneSeat) =>
  waitingFrom(engineOf(events), clock(now), roster).map((w) => w.sessionId);
const holders = (events: AgentEvent[], now: number, roster: Roster = oneSeat) =>
  agentStatesFrom(engineOf(events), clock(now), roster)
    .filter((a) => a.agentId.startsWith("extra:") || a.agentId === "builder")
    .filter((a) => a.state !== "idle")
    .map((a) => a.agentId);

describe("the times live in one place", () => {
  it("lets a plain report go after 2 minutes", () => {
    expect(REPLY_GRACE_MS).toBe(2 * MINUTE);
  });
  it("lets an unanswered prompt go after the same 4 hours the Archive uses", () => {
    expect(WAIT_FOR_OWNER_MS).toBe(4 * HOUR);
    expect(WAIT_FOR_OWNER_MS).toBe(ARCHIVE_AFTER_MS);
  });
});

describe("a finished cloud thread frees its seat", () => {
  const first = (extra: AgentEvent[]) => [builder("a", T0), ...extra, builder("b", T0 + 30 * SECOND)];

  it("keeps the seat for 2 minutes after a plain report, then lets go", () => {
    const events = first([report("a", T0 + MINUTE)]);
    expect(waiting(events, T0 + MINUTE + REPLY_GRACE_MS - 1)).toEqual(["b"]);
    expect(waiting(events, T0 + MINUTE + REPLY_GRACE_MS)).toEqual([]);
  });

  it("lets go at once when the session ended", () => {
    const events = first([note("a", "session_finished", T0 + MINUTE)]);
    expect(waiting(events, T0 + MINUTE)).toEqual([]);
  });

  it("lets go at once when the work is over (the pull request merged)", () => {
    const events = first([report("a", T0 + MINUTE)]);
    const closed = withSeatClosures(engineOf(events), new Map([["a", T0 + 90 * SECOND]]));
    expect(waitingFrom(closed, clock(T0 + 90 * SECOND), oneSeat)).toEqual([]);
    expect(waitingFrom(closed, clock(T0 + 89 * SECOND), oneSeat).map((w) => w.sessionId)).toEqual(["b"]);
  });

  it("does not guess when no fact is given (fails closed to the old rule)", () => {
    const events = first([note("a", "tool_started", T0 + MINUTE, { tool: "Edit" })]);
    expect(waiting(events, T0 + 20 * MINUTE)).toEqual(["b"]);
    expect(waiting(events, T0 + MINUTE + 30 * MINUTE)).toEqual([]);
  });

  it.each([
    ["still thinking", [note("a", "prompt_received", T0 + MINUTE)]],
    ["using a tool", [note("a", "tool_started", T0 + MINUTE, { tool: "Bash" })]],
    [
      "a helper still working",
      [report("a", T0 + MINUTE - SECOND), note("a", "subagent_started", T0 + MINUTE, { helper: "reviewer" })],
    ],
    ["blocked on an approval", [note("a", "approval_requested", T0 + MINUTE, { tool: "Bash" })]],
  ])("keeps the seat while %s", (_name, extra) => {
    const events = first(extra);
    expect(waiting(events, T0 + 10 * MINUTE)).toEqual(["b"]);
  });

  it("keeps the seat of a thread that ended its turn on a question, for the quiet 30 minutes", () => {
    const events = first([
      note("a", "tool_started", T0 + 30 * SECOND, { tool: "AskUserQuestion" }),
      report("a", T0 + MINUTE),
    ]);
    expect(waiting(events, T0 + 10 * MINUTE)).toEqual(["b"]);
    expect(waiting(events, T0 + MINUTE + 30 * MINUTE)).toEqual([]);
  });

  it("keeps the old rule for a plain report on the owner's own computer", () => {
    const events = [
      builder("a", T0, { runsIn: "terminal" }),
      report("a", T0 + MINUTE, { runsIn: "terminal" }),
      builder("b", T0 + 30 * SECOND),
    ];
    expect(waiting(events, T0 + 10 * MINUTE)).toEqual(["b"]);
    expect(waiting(events, T0 + MINUTE + 30 * MINUTE)).toEqual([]);
  });
});

describe("a question or prompt left alone", () => {
  const prompt = (id: string, at: number, runsIn: "cloud" | "terminal") =>
    note(id, "approval_requested", at, { tool: "Bash", runsIn });

  it("keeps an own-computer prompt at 3 hours and frees it at 4", () => {
    const events = [builder("a", T0, { runsIn: "terminal" }), prompt("a", T0 + MINUTE, "terminal")];
    const next = builder("b", T0 + 3 * HOUR);
    expect(waiting([...events, next], T0 + 3 * HOUR + SECOND)).toEqual(["b"]);
    expect(waiting([...events, builder("b", T0 + 4 * HOUR + MINUTE)], T0 + 4 * HOUR + MINUTE)).toEqual([]);
  });

  it("lets a cloud prompt go at 30 minutes, as before", () => {
    const events = [builder("a", T0), prompt("a", T0 + MINUTE, "cloud"), builder("b", T0 + 2 * MINUTE)];
    expect(waiting(events, T0 + 20 * MINUTE)).toEqual(["b"]);
    expect(waiting(events, T0 + MINUTE + 30 * MINUTE)).toEqual([]);
  });

  it("sits down again when the owner answers late", () => {
    const events = [
      builder("a", T0, { runsIn: "terminal" }),
      prompt("a", T0 + MINUTE, "terminal"),
      builder("b", T0 + 5 * HOUR),
      note("b", "tool_started", T0 + 6 * HOUR - MINUTE, { tool: "Edit" }),
      note("a", "prompt_received", T0 + 6 * HOUR, { runsIn: "terminal" }),
    ];
    // b took the seat when a's prompt had gone unanswered for 4 hours; a, speaking again, waits behind b.
    expect(holders(events, T0 + 6 * HOUR + SECOND)).toEqual(["builder"]);
    expect(waiting(events, T0 + 6 * HOUR + SECOND)).toEqual(["a"]);
  });

  it("seats a sixth Builder thread when five rows on prompts were archived as quiet", () => {
    const five = ["p1", "p2", "p3", "p4", "p5"].flatMap((id, i) => [
      builder(id, T0 + i * MINUTE, { runsIn: "terminal" }),
      prompt(id, T0 + i * MINUTE + SECOND, "terminal"),
    ]);
    const now = T0 + ARCHIVE_AFTER_MS + 10 * MINUTE;
    const all = [...five, builder("p6", now - MINUTE)];
    expect(waiting(all, now, withExtras(4))).toEqual([]);
    expect(holders(all, now, withExtras(4))).toEqual(["builder"]);
  });
});

describe("the line", () => {
  it("seats the first in line when a seat frees and moves the others up", () => {
    const events = [
      builder("a", T0),
      report("a", T0 + MINUTE),
      builder("b", T0 + 2 * MINUTE),
      builder("c", T0 + 3 * MINUTE),
      builder("d", T0 + 4 * MINUTE),
    ];
    expect(waiting(events, T0 + 2 * MINUTE + 10 * SECOND)).toEqual(["b", "c", "d"]);
    expect(waiting(events, T0 + MINUTE + REPLY_GRACE_MS + SECOND)).toEqual(["c", "d"]);
  });

  it("fills several freed seats in one pass, in line order", () => {
    const roster = withExtras(2);
    const done = ["a", "b", "c"].flatMap((id, i) => [builder(id, T0 + i * SECOND), report(id, T0 + MINUTE)]);
    const queue = ["d", "e", "f"].map((id, i) => builder(id, T0 + 2 * SECOND + (i + 1) * 10 * SECOND));
    const events = [...done, ...queue];
    expect(waiting(events, T0 + MINUTE + 30 * SECOND, roster)).toEqual(["d", "e", "f"]);
    expect(waiting(events, T0 + MINUTE + REPLY_GRACE_MS, roster)).toEqual([]);
    expect(holders(events, T0 + MINUTE + REPLY_GRACE_MS, roster).sort()).toHaveLength(3);
  });

  it("never goes over the extras limit when seats free together", () => {
    const roster = withExtras(1);
    const events = [
      builder("a", T0),
      builder("b", T0 + SECOND),
      report("a", T0 + MINUTE),
      report("b", T0 + MINUTE),
      builder("c", T0 + 2 * MINUTE),
      builder("d", T0 + 2 * MINUTE + SECOND),
      builder("e", T0 + 2 * MINUTE + 2 * SECOND),
    ];
    const now = T0 + MINUTE + REPLY_GRACE_MS;
    expect(waiting(events, now, roster)).toEqual(["e"]);
    expect(holders(events, now, roster)).toHaveLength(2);
  });
});

describe("a thread that speaks again", () => {
  it("never lost its seat when it continues within 2 minutes", () => {
    const events = [
      builder("a", T0),
      report("a", T0 + MINUTE),
      note("a", "prompt_received", T0 + MINUTE + 90 * SECOND),
      builder("b", T0 + 30 * SECOND),
    ];
    expect(waiting(events, T0 + 2 * MINUTE)).toEqual(["b"]);
    expect(holders(events, T0 + 2 * MINUTE)).toEqual(["builder"]);
  });

  it("takes the same teammate again when free", () => {
    const events = [
      builder("a", T0),
      report("a", T0 + MINUTE),
      note("a", "prompt_received", T0 + 10 * MINUTE),
    ];
    expect(holders(events, T0 + 10 * MINUTE + SECOND)).toEqual(["builder"]);
    expect(waiting(events, T0 + 10 * MINUTE + SECOND)).toEqual([]);
  });

  it("joins the back of the line when its seat was taken, counting from the new news", () => {
    const events = [
      builder("a", T0),
      report("a", T0 + MINUTE),
      builder("b", T0 + 5 * MINUTE),
      builder("c", T0 + 6 * MINUTE),
      note("a", "prompt_received", T0 + 7 * MINUTE),
    ];
    const line = waitingFrom(engineOf(events), clock(T0 + 8 * MINUTE), oneSeat);
    expect(line.map((w) => [w.sessionId, w.since])).toEqual([
      ["c", T0 + 6 * MINUTE],
      ["a", T0 + 7 * MINUTE],
    ]);
  });
});

describe("late notes", () => {
  it("frees the seat from the time the end note was made, and moves nobody who sits", () => {
    const base = [builder("a", T0), builder("b", T0 + 30 * SECOND), report("a", T0 + MINUTE)];
    const before = holders(base, T0 + 2 * MINUTE + 10 * SECOND);
    // The same picture, with a note that reached the office late: its end counts from when it was made.
    const lateEnd = [...base, note("a", "session_finished", T0 + 2 * MINUTE)];
    expect(before).toEqual(["builder"]);
    expect(waiting(lateEnd, T0 + 2 * MINUTE + 10 * SECOND)).toEqual([]);
    expect(holders(lateEnd, T0 + 2 * MINUTE + 10 * SECOND)).toEqual(["builder"]);
  });

  it("lets an old 'reported back' note change nothing once the thread has newer news", () => {
    const events = [
      builder("a", T0),
      note("a", "tool_started", T0 + 5 * MINUTE, { tool: "Edit" }),
      report("a", T0 + MINUTE),
      builder("b", T0 + 30 * SECOND),
    ];
    expect(waiting(events, T0 + 5 * MINUTE + 10 * SECOND)).toEqual(["b"]);
  });
});
