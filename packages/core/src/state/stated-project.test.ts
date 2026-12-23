import { describe, expect, it } from "vitest";
import type { AgentEvent } from "../events/index.ts";
import { applyEvent, emptyEngineState } from "./index.ts";

/* Change `report-project-name-for-every-thread`: a thread's stated project name names its project when nothing else does. */

const T0 = Date.parse("2026-12-23T10:00:00-07:00");
let counter = 0;
const note = (extra: Partial<AgentEvent> & { project?: string }): AgentEvent => ({
  eventId: `e${(counter += 1)}`,
  agentId: "generalist",
  sessionId: "s1",
  project: "unknown",
  type: "tool_started",
  occurredAt: new Date(T0 + counter * 1000).toISOString(),
  source: "claude_code_hook",
  ...extra,
});
const projectOf = (...events: AgentEvent[]) =>
  [...events.reduce(applyEvent, emptyEngineState()).sessions.values()][0]?.project;

describe("the engine and a stated project name", () => {
  it("shows a cloud thread with no repository under its stated name", () => {
    expect(projectOf(note({ projectName: "Next game" }))).toBe("Next game");
  });

  it("finds the name on a later note too", () => {
    expect(projectOf(note({}), note({ projectName: "Next game" }))).toBe("Next game");
  });

  it("never renames a project that came from a repository", () => {
    expect(projectOf(note({ project: "parks-and-recs", projectName: "Other" }))).toBe("parks-and-recs");
  });

  it("keeps the first stated name for the thread", () => {
    expect(projectOf(note({ projectName: "First" }), note({ projectName: "Second" }))).toBe("First");
  });

  it("shows nothing stated as the reserved name, as before", () => {
    expect(projectOf(note({}))).toBe("unknown");
  });
});
