import { describe, expect, it } from "vitest";
import type { AgentEvent } from "../events/index.ts";
import { applyEvent, emptyEngineState } from "./index.ts";

/* Change `projects-fetch-rules-themselves`: a thread's session keeps the rules version its computer reported, as a claim only. */

const T0 = Date.parse("2026-12-26T10:00:00-07:00");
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

describe("the engine and the rules version a thread's computer read", () => {
  it("keeps the version a note reported, through later notes that say nothing", () => {
    expect(sessionOf(note({ rulesVersion: 8 }), note({}))?.rulesVersion).toBe(8);
  });

  it("lets the newest report win, because the computer may read newer rules later", () => {
    expect(sessionOf(note({ rulesVersion: 8 }), note({ rulesVersion: 10 }))?.rulesVersion).toBe(10);
  });

  it("shows nothing when no version was reported", () => {
    expect(sessionOf(note({}))).not.toHaveProperty("rulesVersion");
  });
});
