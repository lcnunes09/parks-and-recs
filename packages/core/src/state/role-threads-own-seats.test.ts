import { describe, expect, it } from "vitest";
import type { AgentEvent } from "../events/index.ts";
import { deriveAgentStates, type Clock, type Roster, type RosterAgent } from "./index.ts";

// own-work-for-role-agent-threads: a thread that runs as a team role arrives as an ordinary main-session note
// (default character, role from its label), so it must be seated and named like any other work thread.
const T0 = Date.parse("2026-12-24T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
const reviewerThread = (sessionId: string, at: number, extra: Partial<AgentEvent> = {}): AgentEvent => {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "next-game",
    type: "prompt_received",
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    runsIn: "cloud",
    role: "reviewer",
    ...extra,
  };
};

describe("threads that run as the same role", () => {
  const events = ["a", "b", "c", "d"].map((id, i) => reviewerThread(id, T0 + i * 1_000));
  const shown = deriveAgentStates(events, clock(T0 + 10_000), roster).filter((a) => a.state === "thinking");

  it("show four different teammate names, the first being the regular Reviewer", () => {
    expect(shown).toHaveLength(4);
    expect(new Set(shown.map((a) => a.agentId)).size).toBe(4);
    expect(shown.some((a) => a.agentId === "reviewer")).toBe(true);
  });

  it("keep their own title when the first message names one", () => {
    const titled = [reviewerThread("a", T0, { sessionName: "Reviewer: check the export" })];
    const [row] = deriveAgentStates(titled, clock(T0 + 1_000), roster).filter((a) => a.state === "thinking");
    expect(JSON.stringify(row)).toContain("check the export");
  });
});
