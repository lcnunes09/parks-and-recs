import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { deriveAgentStates, type Clock, type Roster } from "./index.ts";

const T0 = Date.parse("2026-12-07T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = { agents: () => [{ id: "generalist", scheduled: false, kind: "main-session" }] };

let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId: "generalist",
    sessionId: "session-1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

const sam = (events: AgentEvent[], now: number) =>
  deriveAgentStates(events, clock(now), roster).find((a) => a.agentId === "generalist");

describe("the pull request a session opened (spec: show-me-opens-pr-or-thread)", () => {
  it("is kept from the note that named it, for every later note of the session", () => {
    const events = [
      note("tool_finished", T0, { tool: "Bash", pullRequest: "lcnunes09/parks-and-recs#246" }),
      note("reply_ready", T0 + 1_000),
    ];
    expect(sam(events, T0 + 1_000)?.pullRequest).toBe("lcnunes09/parks-and-recs#246");
  });

  it("uses the newer one when the session opens another", () => {
    const events = [
      note("tool_finished", T0, { pullRequest: "lcnunes09/parks-and-recs#246" }),
      note("tool_finished", T0 + 1_000, { pullRequest: "lcnunes09/parks-and-recs#247" }),
      note("reply_ready", T0 + 2_000),
    ];
    expect(sam(events, T0 + 2_000)?.pullRequest).toBe("lcnunes09/parks-and-recs#247");
  });

  it("is known for a session on your own computer too, not only the cloud", () => {
    const events = [note("reply_ready", T0, { runsIn: "terminal", pullRequest: "a/b#7" })];
    expect(sam(events, T0)?.pullRequest).toBe("a/b#7");
  });

  it("is absent when no note named one", () => {
    expect(sam([note("reply_ready", T0)], T0)?.pullRequest).toBeUndefined();
  });
});
