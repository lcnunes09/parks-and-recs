import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { ASKED_LINE, deriveAgentStates, type Clock, type Roster } from "./index.ts";
import { handOverOf } from "./hand-over-tools.ts";

const T0 = Date.parse("2026-12-12T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = { agents: () => [{ id: "generalist", scheduled: false, kind: "main-session" }] };

let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `hand-${String(counter)}`,
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}
const shown = (events: AgentEvent[], now: number) =>
  deriveAgentStates(events, clock(now), roster).find((a) => a.agentId === "generalist");

describe("a thread that hands the turn to you before its closing note (fix-thread-names-and-status)", () => {
  it("reads as a reply once it posted its message, with no closing note", () => {
    const events = [
      note("prompt_received", T0),
      note("tool_finished", T0 + 1_000, { tool: "mcp__hearthbot__post_message" }),
    ];
    expect(shown(events, T0 + 2_000)?.state).toBe("replied");
  });

  it("needs you once it posted a decision card, with no closing note", () => {
    const events = [
      note("prompt_received", T0),
      note("tool_finished", T0 + 1_000, { tool: "mcp__hearthbot__request_decision" }),
    ];
    const row = shown(events, T0 + 2_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });

  it("goes back to working when you send the next message", () => {
    const events = [
      note("tool_finished", T0 + 1_000, { tool: "mcp__hearthbot__post_message" }),
      note("prompt_received", T0 + 5_000),
    ];
    expect(shown(events, T0 + 6_000)?.state).toBe("thinking");
  });

  it("does not change for an ordinary tool, or a look-alike name", () => {
    const events = [note("tool_finished", T0, { tool: "Bash" })];
    expect(shown(events, T0 + 1_000)?.state).toBe("thinking");
    expect(handOverOf("mcp__other__post_message")).toBeUndefined();
    expect(handOverOf(undefined)).toBeUndefined();
  });
});
