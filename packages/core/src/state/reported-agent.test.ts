import { describe, expect, it } from "vitest";
import type { AgentEvent } from "../events/index.ts";
import { applyEvent, emptyEngineState } from "./index.ts";

/* Change `shared-agent-library`: a thread's session keeps the agent and version it reported, as a claim only. */

const T0 = Date.parse("2026-12-23T10:00:00-07:00");
let counter = 0;
const note = (extra: Partial<AgentEvent>): AgentEvent => ({
  eventId: `e${(counter += 1)}`,
  agentId: "generalist",
  sessionId: "s1",
  project: "parks-and-recs",
  type: "tool_started",
  occurredAt: new Date(T0 + counter * 1000).toISOString(),
  source: "claude_code_hook",
  ...extra,
});
const sessionOf = (...events: AgentEvent[]) =>
  [...events.reduce(applyEvent, emptyEngineState()).sessions.values()][0];

describe("the engine and a reported library agent", () => {
  it("keeps the agent and version a note reported", () => {
    expect(sessionOf(note({ agentName: "iOS builder", agentVersion: 3 }))?.agent).toEqual({
      name: "iOS builder",
      version: 3,
    });
  });

  it("keeps it through later notes that say nothing about it", () => {
    expect(sessionOf(note({ agentName: "iOS builder", agentVersion: 3 }), note({}))?.agent).toEqual({
      name: "iOS builder",
      version: 3,
    });
  });

  it("lets the newest report win, because a thread may follow a newer version later", () => {
    const found = sessionOf(
      note({ agentName: "iOS builder", agentVersion: 3 }),
      note({ agentName: "iOS builder", agentVersion: 5 }),
    );
    expect(found?.agent).toEqual({ name: "iOS builder", version: 5 });
  });

  it("shows nothing when no agent was reported", () => {
    expect(sessionOf(note({}))).not.toHaveProperty("agent");
  });

  it("never keeps half a report", () => {
    expect(sessionOf(note({ agentName: "iOS builder" }))).not.toHaveProperty("agent");
    expect(sessionOf(note({ agentVersion: 3 }))).not.toHaveProperty("agent");
  });
});
