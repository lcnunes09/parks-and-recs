import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { deriveAgentStates, type Clock, type Roster, type RosterAgent } from "./index.ts";

const T0 = Date.parse("2026-12-07T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });

const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  { id: "inbox-manager", scheduled: true, kind: "scheduled-task-group" },
  { id: "codex", scheduled: false, kind: "codex-session" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "mobile-app",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}
const shown = (events: AgentEvent[], now: number) => deriveAgentStates(events, clock(now), roster);
const working = (events: AgentEvent[], now: number) =>
  shown(events, now).filter((a) => a.state === "thinking" || a.state === "calling_tool");

describe("one teammate per thread", () => {
  it("shows four threads on four different teammates, one thread each", () => {
    const events = ["a", "b", "c", "d"].map((id, i) => note(id, "prompt_received", T0 + i * 1_000));
    const people = working(events, T0 + 10_000);
    expect(people.map((p) => p.agentId)).toEqual(["generalist", "spec-writer", "builder", "reviewer"]);
  });

  it("keeps a thread on its teammate across turns", () => {
    const events = [
      note("a", "prompt_received", T0),
      note("b", "prompt_received", T0 + 1_000),
      note("b", "reply_ready", T0 + 2_000),
      note("b", "prompt_received", T0 + 5 * MINUTE),
    ];
    expect(shown(events, T0 + 5 * MINUTE).find((a) => a.agentId === "spec-writer")?.state).toBe("thinking");
  });

  it("gives the same teammates whatever order the notes arrive in", () => {
    const events = ["a", "b", "c"].map((id, i) => note(id, "prompt_received", T0 + i * 1_000));
    const forward = shown(events, T0 + 10_000);
    const backward = shown([...events].reverse(), T0 + 10_000);
    expect(backward).toEqual(forward);
  });

  it("lets a finished thread's teammate take the next thread", () => {
    const events = [
      note("a", "prompt_received", T0),
      note("a", "session_finished", T0 + MINUTE),
      note("b", "prompt_received", T0 + 5 * MINUTE),
    ];
    expect(shown(events, T0 + 6 * MINUTE).find((a) => a.agentId === "generalist")?.state).toBe("thinking");
  });

  it("frees a teammate after 30 quiet minutes", () => {
    const events = [note("a", "prompt_received", T0), note("b", "prompt_received", T0 + 40 * MINUTE)];
    expect(shown(events, T0 + 41 * MINUTE).find((a) => a.agentId === "generalist")?.state).toBe("thinking");
  });

  it("keeps a teammate while their thread waits for you, however long", () => {
    const events = [
      note("a", "approval_requested", T0, { tool: "Bash" }),
      note("b", "prompt_received", T0 + 600 * MINUTE),
    ];
    const everyone = shown(events, T0 + 601 * MINUTE);
    expect(everyone.find((a) => a.agentId === "generalist")?.state).toBe("blocked");
    expect(everyone.find((a) => a.agentId === "spec-writer")?.state).toBe("thinking");
  });

  it("puts a spec thread on the spec writer", () => {
    const events = [note("a", "prompt_received", T0, { workKind: "spec" })];
    expect(working(events, T0 + 1_000).map((a) => a.agentId)).toEqual(["spec-writer"]);
  });

  it("moves a thread once, when its branch kind first becomes known", () => {
    const events = [
      note("a", "prompt_received", T0),
      note("a", "tool_started", T0 + 1_000, { tool: "Edit", workKind: "fix" }),
      note("a", "tool_started", T0 + 2_000, { tool: "Edit" }),
    ];
    expect(working(events, T0 + 3_000).map((a) => a.agentId)).toEqual(["builder"]);
  });

  it("describes an extra teammate and drops them when their thread ends", () => {
    const events = [
      ...["a", "b", "c", "d"].map((id, i) => note(id, "prompt_received", T0 + i * 1_000)),
      note("e", "prompt_received", T0 + 4_000),
    ];
    const extra = shown(events, T0 + 5_000).find((a) => a.agentId === "extra:nova");
    expect(extra?.extra?.name).toBe("Nova");
    expect(extra?.state).toBe("thinking");

    const ended = [...events, note("e", "session_finished", T0 + 6_000)];
    expect(shown(ended, T0 + 7 * MINUTE).some((a) => a.agentId === "extra:nova")).toBe(false);
  });

  it("never gives Codex or a shift's character to a Claude thread", () => {
    const events = ["a", "b", "c", "d", "e"].map((id, i) => note(id, "prompt_received", T0 + i * 1_000));
    const ids = working(events, T0 + 10_000).map((a) => a.agentId);
    expect(ids).not.toContain("codex");
    expect(ids).not.toContain("inbox-manager");
  });

  it("shows a hand-off on the seated teammate, and the helper working at their own desk", () => {
    const events = [
      note("a", "prompt_received", T0),
      note("b", "prompt_received", T0 + 1_000),
      note("b", "subagent_started", T0 + 2_000, { helper: "reviewer" }),
      note("b", "tool_started", T0 + 3_000, { agentId: "reviewer", tool: "Read" }),
    ];
    const everyone = shown(events, T0 + 4_000);
    expect(everyone.find((a) => a.agentId === "spec-writer")?.state).toBe("handoff");
    expect(everyone.find((a) => a.agentId === "reviewer")).toMatchObject({
      state: "calling_tool",
      helperOf: "spec-writer",
    });
  });

  it("follows the owner's thread order when the roster sets one", () => {
    const ordered: Roster = { ...roster, threadOrder: () => ["builder", "generalist"] };
    const events = [note("a", "prompt_received", T0)];
    const first = deriveAgentStates(events, clock(T0 + 1_000), ordered).find((a) => a.state === "thinking");
    expect(first?.agentId).toBe("builder");
  });
});
