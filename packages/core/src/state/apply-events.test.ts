import { describe, expect, it } from "vitest";
import type { AgentEvent } from "../events/index.ts";
import { applyEvent, applyEventInPlace, applyEvents, emptyEngineState, type SessionState } from "./engine.ts";

const makeEvent = (n: number, overrides: Partial<AgentEvent> = {}): AgentEvent => ({
  eventId: `ev-${String(n)}`,
  agentId: "builder",
  sessionId: `s-${String(n % 50)}`,
  project: "parks-and-recs",
  type: n % 2 === 0 ? "tool_started" : "tool_finished",
  tool: "read_file",
  occurredAt: new Date(Date.UTC(2026, 11, 29, 10, 0, 0) + n * 10).toISOString(),
  source: "claude_code_hook",
  ...overrides,
});

describe("applyEvents and applyEventInPlace", () => {
  it("matches folding applyEvent for normal, duplicate, and out-of-order notes without mutating input", () => {
    const start = emptyEngineState();
    const events: AgentEvent[] = [
      makeEvent(1, { type: "prompt_received" }),
      makeEvent(2, { type: "tool_started", sessionId: "s-1" }),
      makeEvent(2, { type: "tool_started", sessionId: "s-1" }), // duplicate id
      makeEvent(3, {
        type: "tool_started",
        sessionId: "s-1",
        occurredAt: new Date(Date.UTC(2026, 11, 29, 9, 59, 0)).toISOString(), // older than latest
      }),
      makeEvent(4, { type: "reply_ready", sessionId: "s-1" }),
      makeEvent(5, {
        type: "tool_finished",
        sessionId: "s-1",
        occurredAt: new Date(Date.UTC(2026, 11, 29, 10, 0, 0) + 40).toISOString(), // same moment as reply_ready
      }),
    ];

    let folded = start;
    for (const event of events) folded = applyEvent(folded, event);

    const batched = applyEvents(start, events);
    expect(batched.sessions).toEqual(folded.sessions);
    expect(batched.seenEventIds).toEqual(folded.seenEventIds);
    expect(start.sessions.size).toBe(0);
    expect(start.seenEventIds.size).toBe(0);

    const sessions = new Map<string, SessionState>();
    const seen = new Set<string>();
    const results = events.map((event) => applyEventInPlace(sessions, seen, event));
    expect(results).toEqual([true, true, false, false, true, false]);
    expect(sessions).toEqual(folded.sessions);
    expect(seen).toEqual(folded.seenEventIds);
  });

  it("applies 25,000 notes linearly without cloning seenEventIds per event", () => {
    const events = Array.from({ length: 25_000 }, (_, i) => makeEvent(i));
    const startedAt = performance.now();
    const state = applyEvents(emptyEngineState(), events);
    const elapsedMs = performance.now() - startedAt;

    expect(state.seenEventIds.size).toBe(25_000);
    expect(state.sessions.size).toBe(50);
    expect(elapsedMs).toBeLessThan(2_000);
  });
});
