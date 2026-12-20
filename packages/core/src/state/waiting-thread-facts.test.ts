import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { applyEvent, emptyEngineState, waitingFrom, type Clock, type Roster } from "./index.ts";

/**
 * show-working-threads-without-desk: a thread in line keeps the facts of its own notes (state, model, whether it has
 * done any work), so the office can say "Working · no desk yet" and keep "Waiting" for a thread that has not worked.
 */

const T0 = Date.parse("2026-12-20T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
// One builder seat and no extras: a second builder thread is always in line.
const oneSeat: Roster = {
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
    eventId: `wtf-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    runsIn: "cloud",
    sessionName: `Builder: ${sessionId}`,
    ...extra,
  };
}

/** Seat "a" holds the only desk; then "b" says what it says, and is the one in line. */
function lineThread(second: AgentEvent[]) {
  let engine = emptyEngineState();
  for (const event of [note("a", "prompt_received", T0), ...second]) engine = applyEvent(engine, event);
  return waitingFrom(engine, clock(T0 + 2 * MINUTE), oneSeat).find((w) => w.sessionId === "b");
}

describe("a thread in line carries its own state", () => {
  it("is marked as having worked once it is thinking or using a tool", () => {
    const thread = lineThread([note("b", "prompt_received", T0 + 1_000)]);
    expect(thread).toMatchObject({ state: "thinking", worked: true });
  });

  it("carries the tool it is using and the model it reported", () => {
    const thread = lineThread([
      note("b", "tool_started", T0 + 1_000, { tool: "Edit", model: "claude-sonnet-5-5" }),
    ]);
    expect(thread).toMatchObject({
      state: "calling_tool",
      tool: "Edit",
      model: "claude-sonnet-5-5",
      worked: true,
    });
  });

  it("is not marked as having worked when it only started", () => {
    const thread = lineThread([note("b", "session_started", T0 + 1_000)]);
    expect(thread?.worked).toBeUndefined();
  });

  it("carries a reply as replied, and counts it as work done", () => {
    const thread = lineThread([
      note("b", "prompt_received", T0 + 1_000),
      note("b", "reply_ready", T0 + 30_000),
    ]);
    expect(thread).toMatchObject({ state: "replied", worked: true });
  });

  it("carries a question as blocked with its words", () => {
    const thread = lineThread([note("b", "approval_requested", T0 + 1_000, { tool: "Bash" })]);
    expect(thread).toMatchObject({ state: "blocked", tool: "Bash" });
  });
});
