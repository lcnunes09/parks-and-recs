import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import {
  agentStatesFrom,
  applyEvent,
  emptyEngineState,
  withSeatClosures,
  type Clock,
  type Roster,
} from "../state/index.ts";
import { threadBoardFrom } from "./thread-board.ts";
import { seatClosuresOf, type PullRequestRecord } from "./pull-requests.ts";
import { MERGE_GRACE_MS } from "./open-items.ts";

/** free-seat-when-turn-ends, work layer: facts about ended pull requests reach seating; rows keep their words. */

const T0 = Date.parse("2026-12-20T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = {
  agents: () => [
    { id: "generalist", scheduled: false, kind: "main-session" },
    { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  ],
  maxExtras: () => 0,
};

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `fsb-${String(counter)}`,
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
const record = (number: number, state: PullRequestRecord["state"], at?: number): PullRequestRecord => ({
  repo: "me/parks",
  number,
  branch: `claude/b${String(number)}`,
  state,
  ...(at !== undefined ? { at } : {}),
});
const engineOf = (events: AgentEvent[]) =>
  events.reduce((engine, event) => applyEvent(engine, event), emptyEngineState());

describe("which threads' work is over", () => {
  const sessions = (lastEventAt: number, pullRequest?: string) => [
    { sessionId: "a", lastEventAt, ...(pullRequest !== undefined ? { pullRequest } : {}) },
  ];

  it("gives the moment a merged or closed pull request ended", () => {
    expect(seatClosuresOf(sessions(T0, "me/parks#1"), [record(1, "merged", T0 + MINUTE)])).toEqual(
      new Map([["a", T0 + MINUTE]]),
    );
    expect(seatClosuresOf(sessions(T0, "Me/Parks#1"), [record(1, "closed", T0 + MINUTE)]).get("a")).toBe(
      T0 + MINUTE,
    );
  });

  it("gives nothing for an open pull request, an unknown one, or one with no time (fails closed)", () => {
    expect(seatClosuresOf(sessions(T0, "me/parks#1"), [record(1, "open")]).size).toBe(0);
    expect(seatClosuresOf(sessions(T0, "me/parks#1"), [record(1, "draft")]).size).toBe(0);
    expect(seatClosuresOf(sessions(T0, "me/parks#2"), [record(1, "merged", T0)]).size).toBe(0);
    expect(seatClosuresOf(sessions(T0, "me/parks#1"), [record(1, "merged")]).size).toBe(0);
    expect(seatClosuresOf(sessions(T0), [record(1, "merged", T0)]).size).toBe(0);
    expect(seatClosuresOf(sessions(T0, "me/parks#1"), []).size).toBe(0);
  });

  it("ignores a pull request that ended before the thread went on with new work", () => {
    const merged = T0;
    expect(
      seatClosuresOf(sessions(merged + MERGE_GRACE_MS + 1, "me/parks#1"), [record(1, "merged", merged)]).size,
    ).toBe(0);
    expect(
      seatClosuresOf(sessions(merged + MERGE_GRACE_MS, "me/parks#1"), [record(1, "merged", merged)]).size,
    ).toBe(1);
  });
});

describe("what the owner sees when a seat is let go", () => {
  const events = [
    note("a", "prompt_received", T0, { sessionName: "Builder: first", pullRequest: "me/parks#1" }),
    note("a", "tool_started", T0 + MINUTE, { tool: "Bash" }),
    note("a", "reply_ready", T0 + 2 * MINUTE),
    note("b", "prompt_received", T0 + 2 * MINUTE + 10_000, { sessionName: "Builder: second" }),
  ];

  it("takes the waiting thread out of the line once the pull request merges, with no row lost", () => {
    const engine = engineOf(events);
    const now = T0 + 3 * MINUTE;
    const line = (e: typeof engine) => threadBoardFrom(e, clock(now), roster).waiting.map((w) => w.sessionId);
    expect(line(engine)).toEqual(["b"]);

    const closed = withSeatClosures(
      engine,
      seatClosuresOf(engine.sessions.values(), [record(1, "merged", T0 + 2 * MINUTE + 20_000)]),
    );
    const board = threadBoardFrom(closed, clock(now), roster);
    expect(board.waiting).toEqual([]);
    // Both threads still have their rows; a finished row shows no desk of its own.
    expect(board.lone.map((r) => r.sessionId).sort()).toEqual(["a", "b"]);
    const builder = agentStatesFrom(closed, clock(now), roster).find((s) => s.agentId === "builder");
    expect(builder?.state).toBe("thinking");
  });

  it("keeps a row for a thread that finished while it was still in line (it never vanishes)", () => {
    const line = [
      note("a", "prompt_received", T0, { sessionName: "Builder: first" }),
      note("a", "tool_started", T0 + 10 * MINUTE, { tool: "Edit" }),
      note("b", "prompt_received", T0 + MINUTE, { sessionName: "Builder: second" }),
      note("b", "reply_ready", T0 + 2 * MINUTE),
    ];
    const engine = engineOf(line);
    const waitingAt = (min: number) =>
      threadBoardFrom(engine, clock(T0 + min * MINUTE), roster).waiting.map((w) => w.sessionId);
    // Still in line while it is within its 2 minutes of grace.
    expect(waitingAt(3)).toEqual(["b"]);
    // Finished: no longer in the line, but its row is still there, and it sits at no desk.
    const board = threadBoardFrom(engine, clock(T0 + 5 * MINUTE), roster);
    expect(board.waiting).toEqual([]);
    expect(board.lone.map((r) => r.sessionId).sort()).toEqual(["a", "b"]);
    const builder = agentStatesFrom(engine, clock(T0 + 5 * MINUTE), roster).find(
      (s) => s.agentId === "builder",
    );
    expect(builder?.state).toBe("calling_tool");
  });

  it("keeps a working thread in line only until a seat is free", () => {
    const line = [
      note("a", "prompt_received", T0, { sessionName: "Builder: first" }),
      note("a", "tool_started", T0 + 10 * MINUTE, { tool: "Edit" }),
      note("b", "prompt_received", T0 + MINUTE, { sessionName: "Builder: second" }),
      note("b", "tool_started", T0 + 5 * MINUTE, { tool: "Bash" }),
    ];
    const engine = engineOf(line);
    const waitingAt = (min: number) =>
      threadBoardFrom(engine, clock(T0 + min * MINUTE), roster).waiting.map((w) => w.sessionId);
    expect(waitingAt(6)).toEqual(["b"]);
  });
});
