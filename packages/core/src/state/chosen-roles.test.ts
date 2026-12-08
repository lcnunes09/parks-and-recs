import { describe, expect, it } from "vitest";
import type { AgentEvent } from "../events/index.ts";
import { agentStatesFrom, applyEvent, emptyEngineState, type Roster, type RosterAgent } from "./index.ts";
import { withChosenRoles } from "./chosen-roles.ts";

const T0 = Date.parse("2026-12-08T10:00:00-07:00");
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };
const clock = { now: () => new Date(T0 + 5_000) };

const prompt = (sessionId: string, sessionName: string): AgentEvent => ({
  eventId: `e-${sessionId}`,
  agentId: "generalist",
  sessionId,
  project: "parks-and-recs",
  type: "prompt_received",
  occurredAt: new Date(T0).toISOString(),
  source: "claude_code_hook",
  sessionName,
});

const engineOf = (...events: AgentEvent[]) => events.reduce(applyEvent, emptyEngineState());
const working = (engine: ReturnType<typeof engineOf>) =>
  agentStatesFrom(engine, clock, roster)
    .filter((s) => s.state === "thinking")
    .map((s) => s.agentId);
const generalist = (engine: ReturnType<typeof engineOf>) =>
  agentStatesFrom(engine, clock, roster).find((s) => s.agentId === "generalist");

describe("a role the owner chose for a thread with none", () => {
  it("seats the thread on that role and drops the 'no role yet' mark", () => {
    const engine = engineOf(prompt("a", "Find why the start is slow"));
    expect(generalist(engine)?.roleMissing).toBe(true);
    const chosen = withChosenRoles(engine, new Map([["a", "reviewer"]]));
    expect(working(chosen)).toEqual(["reviewer"]);
    expect(generalist(chosen)?.roleMissing).toBeUndefined();
  });

  it("never replaces a role the thread named itself", () => {
    const engine = engineOf(prompt("a", "Builder: Fix export"));
    expect(working(withChosenRoles(engine, new Map([["a", "reviewer"]])))).toEqual(["builder"]);
  });

  it("ignores a role that is not on the closed list", () => {
    const engine = engineOf(prompt("a", "Find why the start is slow"));
    const chosen = withChosenRoles(engine, new Map([["a", "plumber"]]));
    expect(generalist(chosen)?.roleMissing).toBe(true);
  });

  it("changes nothing for other threads, and nothing for no choices", () => {
    const engine = engineOf(prompt("a", "Untitled"), prompt("b", "Builder: Two"));
    expect(withChosenRoles(engine, new Map())).toBe(engine);
    expect(working(withChosenRoles(engine, new Map([["a", "quick fix"]])))).toContain("builder");
  });
});
