import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { deriveFeatures } from "../work/features.ts";
import { deriveAgentStates, waitingThreads, type Clock, type Roster, type RosterAgent } from "./index.ts";

const T0 = Date.parse("2026-12-07T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });

const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "spec-writer", scheduled: false, kind: "claude-code-subagent" },
  { id: "ux-designer", scheduled: false, kind: "claude-code-subagent" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  { id: "qa-tester", scheduled: false, kind: "claude-code-subagent" },
  { id: "release-keeper", scheduled: false, kind: "claude-code-subagent" },
  { id: "codex", scheduled: false, kind: "codex-session" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(
  sessionId: string,
  type: EventType,
  at: number,
  extra: Partial<AgentEvent> = {},
  project = "mobile-app",
): AgentEvent {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project,
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}
const shown = (events: AgentEvent[], now: number) => deriveAgentStates(events, clock(now), roster);
const working = (events: AgentEvent[], now: number) =>
  shown(events, now)
    .filter((a) => a.state === "thinking" || a.state === "calling_tool")
    .map((a) => a.agentId);

describe("a thread's kind comes from its title", () => {
  it("puts an investigation on the builder, never the spec writer", () => {
    const events = [
      note("busy", "prompt_received", T0, { sessionName: "Research chart tools" }),
      note("probe", "prompt_received", T0 + 1_000, { sessionName: "Find why Sam shows Opus" }),
    ];
    expect(working(events, T0 + 5_000)).toEqual(["generalist", "builder"]);
  });

  it("shows a thread whose title arrives a moment later on that teammate from the start", () => {
    const events = [
      note("a", "prompt_received", T0),
      note("a", "tool_started", T0 + 2_000, { tool: "Read", sessionName: "Fix the layout bug" }),
    ];
    const states = shown(events, T0 + 5_000);
    expect(working(events, T0 + 5_000)).toEqual(["builder"]);
    expect(states.find((a) => a.agentId === "builder")?.earlierTeammates).toBeUndefined();
  });

  it("leaves a thread with an unreadable title on Sam", () => {
    const events = [note("a", "prompt_received", T0, { sessionName: "Sam and the model" })];
    expect(working(events, T0 + 1_000)).toEqual(["generalist"]);
  });

  it("brings an extra for a second fix, not a teammate with another role", () => {
    const events = [
      note("a", "prompt_received", T0, { sessionName: "Fix one" }),
      note("b", "prompt_received", T0 + 1_000, { sessionName: "Fix two" }),
    ];
    expect(working(events, T0 + 5_000)).toEqual(["builder", "extra:nova"]);
  });
});

describe("a thread handed from teammate to teammate", () => {
  const spec = (at: number, extra: Partial<AgentEvent> = {}) =>
    note("t", "tool_started", at, {
      tool: "Write",
      workKind: "spec",
      sessionName: "Find why exports fail",
      ...extra,
    });

  it("moves from the spec writer to the builder and frees the spec writer", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "spec" }),
      note("t", "tool_started", T0 + 20 * MINUTE, { tool: "Edit", workKind: "feat" }),
    ];
    const now = T0 + 21 * MINUTE;
    expect(working(events.slice(0, 1), T0 + MINUTE)).toEqual(["spec-writer"]);
    expect(working(events, now)).toEqual(["builder"]);
    const states = shown(events, now);
    expect(states.find((a) => a.agentId === "builder")?.earlierTeammates).toEqual(["spec-writer"]);
    expect(states.find((a) => a.agentId === "spec-writer")?.state).toBe("idle");
  });

  it("lets the freed teammate take the next thread", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "spec" }),
      note("t", "tool_started", T0 + 20 * MINUTE, { tool: "Edit", workKind: "feat" }),
      note("u", "prompt_received", T0 + 21 * MINUTE, { workKind: "docs" }),
    ];
    expect(working(events, T0 + 22 * MINUTE)).toEqual(["spec-writer", "builder"]);
  });

  it("keeps the thread where it is when nothing new says the phase changed", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "spec" }),
      note("t", "tool_started", T0 + 5 * MINUTE, { tool: "Edit" }),
      note("t", "tool_started", T0 + 6 * MINUTE, { tool: "Edit", workKind: "spec" }),
    ];
    expect(working(events, T0 + 7 * MINUTE)).toEqual(["spec-writer"]);
  });

  it("does not let a later title override the branch", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "spec" }),
      note("t", "tool_started", T0 + MINUTE, { tool: "Edit", sessionName: "Fix everything" }),
    ];
    expect(working(events, T0 + 2 * MINUTE)).toEqual(["spec-writer"]);
  });

  it("shows no hand-over from one building kind to another", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "feat" }),
      note("t", "tool_started", T0 + MINUTE, { tool: "Edit", workKind: "fix" }),
    ];
    const states = shown(events, T0 + 2 * MINUTE);
    expect(states.find((a) => a.agentId === "builder")?.state).not.toBe("idle");
    expect(states.find((a) => a.agentId === "builder")?.earlierTeammates).toBeUndefined();
  });

  it("is the same picture in any arrival order", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "spec" }),
      note("t", "tool_started", T0 + 20 * MINUTE, { tool: "Edit", workKind: "feat" }),
      note("u", "prompt_received", T0 + 21 * MINUTE, { workKind: "docs" }),
    ];
    // Each thread's own notes stay in order (a late note never rewinds a thread); threads can arrive in any order.
    const swapped = [events[2] as AgentEvent, events[0] as AgentEvent, events[1] as AgentEvent];
    expect(shown(swapped, T0 + 22 * MINUTE)).toEqual(shown(events, T0 + 22 * MINUTE));
  });

  it("keeps the thread as one feature, with each stage's work on its own teammate and no approval", () => {
    const events = [
      note("t", "prompt_received", T0, { workKind: "spec", feature: "refunds" }),
      note("t", "tool_started", T0 + 20 * MINUTE, { tool: "Edit", workKind: "feat", feature: "refunds" }),
    ];
    const features = deriveFeatures(events, clock(T0 + 21 * MINUTE), roster);
    expect(features).toHaveLength(1);
    const steps = features[0]?.steps ?? [];
    expect(steps.find((s) => s.stage === "spec")?.teammate).toBe("spec-writer");
    expect(steps.find((s) => s.stage === "build")?.teammate).toBe("builder");
    expect(features[0]?.waiting).toBeUndefined();
  });

  it("makes no feature for an investigation without a feature branch", () => {
    const events = [note("t", "prompt_received", T0, { sessionName: "Find why exports fail" })];
    expect(deriveFeatures(events, clock(T0 + MINUTE), roster)).toEqual([]);
    expect(spec(T0)).toBeDefined();
  });
});

describe("any project", () => {
  it("seats by title alone with no branch, in a project with no repository", () => {
    const events = [
      note("a", "prompt_received", T0, { sessionName: "Research newsletter tools" }, "email-helper"),
    ];
    expect(working(events, T0 + 1_000)).toEqual(["generalist"]);
  });

  it("treats the same kind of work the same in unrelated projects", () => {
    const events = [
      note("a", "prompt_received", T0, { sessionName: "Fix a typo" }, "project-one"),
      note("b", "prompt_received", T0 + 1_000, { sessionName: "Fix a layout bug" }, "project-two"),
    ];
    expect(working(events, T0 + 5_000)).toEqual(["builder", "extra:nova"]);
  });

  it("seats a cloud thread on a generic branch by its title, in a project nobody configured", () => {
    const events = [
      note(
        "a",
        "prompt_received",
        T0,
        { sessionName: "Write a spec for refunds", runsIn: "cloud" },
        "brand-new",
      ),
    ];
    expect(working(events, T0 + 1_000)).toEqual(["spec-writer"]);
  });
});

describe("work that waits for a skill", () => {
  it("lists a thread waiting for a builder, still running, and keeps it off every desk", () => {
    const limited: Roster = { ...roster, maxExtras: () => 0 };
    const events = [
      note("a", "prompt_received", T0, { sessionName: "Fix one" }),
      note("b", "prompt_received", T0 + 1_000, { sessionName: "Fix two", project: "other" }),
    ];
    const now = clock(T0 + 5_000);
    const states = deriveAgentStates(events, now, limited);
    expect(states.filter((s) => s.state === "thinking").map((s) => s.agentId)).toEqual(["builder"]);
    const waiting = waitingThreads(events, now, limited);
    expect(waiting).toEqual([
      expect.objectContaining({ sessionName: "Fix two", skill: "builder", since: T0 + 1_000 }),
    ]);
  });
});
