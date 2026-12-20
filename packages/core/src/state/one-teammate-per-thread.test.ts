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
/** Four threads that each fit a different teammate: Sam (unknown), the spec writer, the builder, the reviewer. */
const FOUR: Partial<AgentEvent>[] = [
  { sessionName: "Generalist: look into it" },
  { sessionName: "Spec writer: plan it" },
  { sessionName: "Builder: build it" },
  { sessionName: "Reviewer: review it" },
];
const fourThreads = () =>
  ["a", "b", "c", "d"].map((id, i) => note(id, "prompt_received", T0 + i * 1_000, FOUR.at(i) ?? {}));
const shown = (events: AgentEvent[], now: number) => deriveAgentStates(events, clock(now), roster);
const working = (events: AgentEvent[], now: number) =>
  shown(events, now).filter((a) => a.state === "thinking" || a.state === "calling_tool");

describe("one teammate per thread", () => {
  it("shows four threads on four different teammates, one thread each", () => {
    const events = fourThreads();
    const people = working(events, T0 + 10_000);
    expect(people.map((p) => p.agentId)).toEqual(["generalist", "spec-writer", "builder", "reviewer"]);
  });

  it("keeps a thread on its teammate across turns", () => {
    const events = [
      note("a", "prompt_received", T0),
      note("b", "prompt_received", T0 + 1_000, { sessionName: "Spec writer: plan it" }),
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

  it("keeps a teammate while their thread waits for you, up to 4 hours", () => {
    const events = [
      note("a", "approval_requested", T0, { tool: "Bash" }),
      note("b", "prompt_received", T0 + 180 * MINUTE),
    ];
    const everyone = shown(events, T0 + 181 * MINUTE);
    expect(everyone.find((a) => a.agentId === "generalist")?.state).toBe("blocked");
    expect(everyone.find((a) => a.agentId === "extra:nova")?.state).toBe("thinking");
  });

  it("frees a teammate whose thread waited for you for 4 hours (free-seat-when-turn-ends)", () => {
    const events = [
      note("a", "approval_requested", T0, { tool: "Bash" }),
      note("b", "prompt_received", T0 + 600 * MINUTE),
    ];
    const everyone = shown(events, T0 + 601 * MINUTE);
    expect(everyone.find((a) => a.agentId === "generalist")?.state).toBe("thinking");
    expect(everyone.find((a) => a.agentId === "extra:nova")).toBeUndefined();
  });

  it("puts a thread that names the spec writer on the spec writer", () => {
    const events = [note("a", "prompt_received", T0, { sessionName: "Spec writer: plan it" })];
    expect(working(events, T0 + 1_000).map((a) => a.agentId)).toEqual(["spec-writer"]);
  });

  it("describes an extra teammate and drops them when their thread ends", () => {
    const events = [...fourThreads(), note("e", "prompt_received", T0 + 4_000)];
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
      note("b", "prompt_received", T0 + 1_000, { sessionName: "Spec writer: plan it" }),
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

describe("one teammate per Codex session (connect-codex-windows-app)", () => {
  const codex = (sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}) =>
    note(sessionId, type, at, { agentId: "codex", source: "codex_hook", ...extra });

  it("shows the first Codex session on Remy and each further one on an extra with the Codex kind", () => {
    const events = ["c1", "c2", "c3"].map((id, i) => codex(id, "prompt_received", T0 + i * 1_000));
    const everyone = shown(events, T0 + 5_000);

    expect(everyone.find((a) => a.agentId === "codex")?.state).toBe("thinking");
    const extras = everyone.filter((a) => a.extra !== undefined);
    expect(extras.map((a) => [a.agentId, a.extra?.name, a.extra?.kind])).toEqual([
      ["extra:milo", "Milo", "codex-session"],
      ["extra:nova", "Nova", "codex-session"],
    ]);
  });

  it("keeps Remy on his session when another Codex session ends", () => {
    const events = [
      codex("c1", "prompt_received", T0),
      codex("c2", "prompt_received", T0 + 1_000),
      codex("c2", "session_finished", T0 + 2_000),
    ];
    const everyone = shown(events, T0 + 3_000);
    expect(everyone.find((a) => a.agentId === "codex")?.state).toBe("thinking");
  });

  it("lets an extra Codex teammate leave after 30 quiet minutes", () => {
    const events = [codex("c1", "prompt_received", T0), codex("c2", "prompt_received", T0 + 1_000)];
    expect(shown(events, T0 + 5 * MINUTE).some((a) => a.extra !== undefined)).toBe(true);
    expect(shown(events, T0 + 40 * MINUTE).some((a) => a.extra !== undefined)).toBe(false);
  });

  it("never mixes Claude threads and Codex sessions on one teammate", () => {
    const events = [codex("c1", "prompt_received", T0), note("a", "prompt_received", T0 + 1_000)];
    const everyone = shown(events, T0 + 2_000);
    expect(everyone.find((a) => a.agentId === "generalist")?.state).toBe("thinking");
    expect(everyone.some((a) => a.extra !== undefined)).toBe(false);
  });

  it("shares extra names across tools, so two extras never have the same name", () => {
    const events = [
      ...fourThreads(),
      note("e", "prompt_received", T0 + 4_000),
      codex("c1", "prompt_received", T0 + 5_000),
      codex("c2", "prompt_received", T0 + 6_000),
    ];
    const names = shown(events, T0 + 10_000)
      .filter((a) => a.extra !== undefined)
      .map((a) => a.extra?.name);
    expect(names.sort()).toEqual(["Milo", "Nova"]);
  });

  it("never gives an extra the name of a regular teammate or a hire", () => {
    const withHire: Roster = {
      agents: () => [...team, { id: "wren", scheduled: false, kind: "claude-code-subagent", name: "Nova" }],
    };
    const events = [...fourThreads(), note("e", "prompt_received", T0 + 4_000)];
    const extra = deriveAgentStates(events, clock(T0 + 10_000), withHire).find((a) => a.extra !== undefined);
    expect(extra?.extra?.name).toBe("Milo");
    expect(extra?.agentId).toBe("extra:milo");
  });
});
