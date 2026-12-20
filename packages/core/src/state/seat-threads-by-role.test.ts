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
const shown = (events: AgentEvent[], now: number, r: Roster = roster) =>
  deriveAgentStates(events, clock(now), r);
const working = (events: AgentEvent[], now: number, r: Roster = roster) =>
  shown(events, now, r)
    .filter((a) => a.state === "thinking" || a.state === "calling_tool")
    .map((a) => a.agentId);
const start = (id: string, title: string, at = T0, extra: Partial<AgentEvent> = {}, project?: string) =>
  note(id, "prompt_received", at, { sessionName: title, ...extra }, project);

describe("a thread is seated by the role its title names", () => {
  it("seats each role on its teammate, with nobody else", () => {
    const events = [
      start("a", "Reviewer: Review the board", T0),
      start("b", "Spec writer: Plan refunds", T0 + 1_000),
      start("c", "QA tester: Check the card", T0 + 2_000),
    ];
    expect(working(events, T0 + 5_000)).toEqual(["spec-writer", "reviewer", "qa-tester"]);
  });

  it("seats every spelling of a quick fix title on the builder, quick", () => {
    for (const title of ["Quick fix: Broken cover image on game card", "quick-fix: x", "Quickfix: x"]) {
      const events = [start("q", title)];
      expect(working(events, T0 + 5_000)).toEqual(["builder"]);
    }
  });

  it("seats a Quick fix on the builder and says it is quick", () => {
    const events = [start("a", "Quick fix: typo on the Team panel")];
    const states = shown(events, T0 + 1_000);
    expect(working(events, T0 + 1_000)).toEqual(["builder"]);
    expect(states.find((s) => s.agentId === "builder")?.quick).toBe(true);
  });

  it("keeps a thread on its role when its branch changes", () => {
    const events = [
      start("a", "Builder: Prepare the spec", T0, { workKind: "feat" }),
      note("a", "tool_started", T0 + 20 * MINUTE, { tool: "Write", workKind: "spec" }),
    ];
    expect(working(events, T0 + 21 * MINUTE)).toEqual(["builder"]);
  });

  it("keeps the role the thread started with, even if the title later says another", () => {
    const events = [
      start("a", "Builder: Fix export"),
      note("a", "tool_started", T0 + MINUTE, { tool: "Edit", sessionName: "Reviewer: Fix export" }),
    ];
    expect(working(events, T0 + 2 * MINUTE)).toEqual(["builder"]);
  });

  it("does not guess a role from a verb, a branch or a project", () => {
    const events = [start("a", "Find why Sam shows Opus", T0, { workKind: "spec" })];
    const states = shown(events, T0 + 1_000);
    expect(working(events, T0 + 1_000)).toEqual(["generalist"]);
    expect(states.find((s) => s.agentId === "generalist")?.roleMissing).toBe(true);
  });

  it("treats a word that is not a role as no role", () => {
    const events = [start("a", "Plumber: Fix the pipes")];
    expect(shown(events, T0 + 1_000).find((s) => s.agentId === "generalist")?.roleMissing).toBe(true);
  });

  it("does not flag a thread that named a role", () => {
    const events = [start("a", "Generalist: Look into the slow start")];
    expect(shown(events, T0 + 1_000).find((s) => s.agentId === "generalist")?.roleMissing).toBeUndefined();
  });

  it("is the same picture in any arrival order of threads", () => {
    const events = [
      start("a", "Builder: One", T0),
      start("b", "Builder: Two", T0 + 1_000),
      start("c", "Reviewer: Three", T0 + 2_000),
    ];
    const swapped = [events[2] as AgentEvent, events[0] as AgentEvent, events[1] as AgentEvent];
    expect(shown(swapped, T0 + 5_000)).toEqual(shown(events, T0 + 5_000));
  });
});

describe("hiring and waiting", () => {
  it("hires an extra with the same role when the right teammate is busy", () => {
    const events = [start("a", "Builder: One"), start("b", "Builder: Two", T0 + 1_000)];
    const states = shown(events, T0 + 5_000);
    expect(working(events, T0 + 5_000)).toEqual(["builder", "extra:nova"]);
    expect(states.find((s) => s.agentId === "extra:nova")?.extra?.skill).toBe("builder");
  });

  it("lists a thread waiting for a builder with its project, still running, and keeps it off every desk", () => {
    const limited: Roster = { ...roster, maxExtras: () => 0 };
    const events = [
      start("a", "Builder: One", T0, {}, "project-one"),
      start("b", "Builder: Two", T0 + 1_000, {}, "project-two"),
    ];
    const now = clock(T0 + 5_000);
    expect(working(events, T0 + 5_000, limited)).toEqual(["builder"]);
    expect(waitingThreads(events, now, limited)).toEqual([
      expect.objectContaining({
        sessionName: "Builder: Two",
        project: "project-two",
        skill: "builder",
        since: T0 + 1_000,
      }),
    ]);
  });
});

describe("any project", () => {
  it("seats by role alone, with no branch, in a project with no repository", () => {
    const events = [start("a", "Generalist: Research newsletter tools", T0, {}, "email-helper")];
    expect(working(events, T0 + 1_000)).toEqual(["generalist"]);
  });

  it("seats a cloud thread on a generic branch in a project nobody configured", () => {
    const events = [start("a", "Spec writer: Plan refunds", T0, { runsIn: "cloud" }, "brand-new")];
    expect(working(events, T0 + 1_000)).toEqual(["spec-writer"]);
  });

  it("treats the same role the same in unrelated projects", () => {
    const events = [
      start("a", "Builder: Fix a typo", T0, {}, "project-one"),
      start("b", "Builder: Fix a layout bug", T0 + 1_000, {}, "project-two"),
    ];
    expect(working(events, T0 + 5_000)).toEqual(["builder", "extra:nova"]);
  });
});

describe("a feature as a chain of threads", () => {
  const feature = "refunds";
  const spec = { feature, workKind: "spec" } as const;
  const build = { feature, workKind: "feat" } as const;

  it("shows one row, with each stage credited to the teammate who did it", () => {
    const events = [
      start("s", "Spec writer: Plan refunds", T0, spec),
      note("s", "session_finished", T0 + 5 * MINUTE),
      start("b", "Builder: Build refunds", T0 + 10 * MINUTE, build),
    ];
    const features = deriveFeatures(events, clock(T0 + 11 * MINUTE), roster);
    expect(features).toHaveLength(1);
    const steps = features[0]?.steps ?? [];
    expect(steps.find((s) => s.stage === "spec")?.teammate).toBe("spec-writer");
    expect(steps.find((s) => s.stage === "build")?.teammate).toBe("builder");
  });

  it("counts a reviewer's thread on the builder's branch as review, and leaves build to the builder", () => {
    const events = [
      start("b", "Builder: Build refunds", T0, build),
      start("r", "Reviewer: Review refunds", T0 + MINUTE, build),
    ];
    const steps = deriveFeatures(events, clock(T0 + 2 * MINUTE), roster)[0]?.steps ?? [];
    expect(steps.find((s) => s.stage === "build")?.teammate).toBe("builder");
    expect(steps.find((s) => s.stage === "review")?.teammate).toBe("reviewer");
  });

  it("does not approve a stage when the next phase starts", () => {
    const events = [
      start("s", "Spec writer: Plan refunds", T0, spec),
      note("s", "session_finished", T0 + 5 * MINUTE),
      start("b", "Builder: Build refunds", T0 + 10 * MINUTE, build),
    ];
    const feature = deriveFeatures(events, clock(T0 + 11 * MINUTE), roster)[0];
    expect(feature?.waiting).toBe("spec");
  });

  it("makes no feature for an investigation without a feature branch", () => {
    const events = [start("t", "Builder: Find why exports fail")];
    expect(deriveFeatures(events, clock(T0 + MINUTE), roster)).toEqual([]);
  });

  it("gives a generalist thread no stage", () => {
    const events = [start("g", "Generalist: Look into refunds", T0, build)];
    const steps = deriveFeatures(events, clock(T0 + MINUTE), roster)[0]?.steps ?? [];
    expect(steps.every((s) => !s.seen)).toBe(true);
  });

  it("keeps the old branch stage for a thread with no role", () => {
    const events = [note("a", "prompt_received", T0, build)];
    const steps = deriveFeatures(events, clock(T0 + MINUTE), roster)[0]?.steps ?? [];
    expect(steps.find((s) => s.stage === "build")?.seen).toBe(true);
  });
});

describe("a role named in the first message (seat-threads-by-role)", () => {
  it("seats a thread whose title says nothing on the role its first message named", () => {
    const events = [
      note("c", "prompt_received", T0, { sessionName: "Some platform title", role: "reviewer" }),
    ];
    expect(working(events, T0 + MINUTE)).toEqual(["reviewer"]);
  });

  it("joins the thread to the feature its first message named, with no branch", () => {
    const events = [note("c", "prompt_received", T0, { role: "builder", feature: "show-questions" })];
    const [feature] = deriveFeatures(events, clock(T0 + MINUTE), roster);
    expect(feature).toMatchObject({ name: "show-questions", stage: "build" });
  });

  it("keeps the first role found, from the lines or the title, for the thread's life", () => {
    const events = [
      note("c", "prompt_received", T0, { role: "builder" }),
      note("c", "tool_started", T0 + MINUTE, { sessionName: "Reviewer: later title", role: "reviewer" }),
    ];
    expect(working(events, T0 + 2 * MINUTE)).toEqual(["builder"]);
  });

  it("falls back to the title tag when the lines named no role", () => {
    const events = [note("c", "prompt_received", T0, { sessionName: "Spec writer: plan it" })];
    expect(working(events, T0 + MINUTE)).toEqual(["spec-writer"]);
  });

  it("makes a quick fix of a role line that says so", () => {
    const events = [note("c", "prompt_received", T0, { role: "quick fix", feature: "typo" })];
    const [feature] = deriveFeatures(events, clock(T0 + MINUTE), roster);
    expect(feature?.steps.map((step) => step.stage)).toEqual(["build", "review", "ship"]);
  });
});

describe("a silent cloud thread lets go of its seat (find-thread-role-reliably, ghost seats)", () => {
  const limited: Roster = { ...roster, maxExtras: () => 0 };
  const HOUR = 60 * MINUTE;
  /** A cloud thread that asked for an approval and then went silent: its session never says it ended. */
  const stuck = (id: string) => [
    start(id, "Builder: Old", T0, { runsIn: "cloud" }),
    note(id, "approval_requested", T0 + MINUTE, { runsIn: "cloud" }),
  ];

  it("does not keep the right teammate busy for a new thread long after it went quiet", () => {
    const events = [...stuck("old"), start("new", "Builder: New", T0 + 2 * HOUR)];
    expect(waitingThreads(events, clock(T0 + 2 * HOUR + 5_000), limited)).toEqual([]);
    expect(working(events, T0 + 2 * HOUR + 5_000, limited)).toEqual(["builder"]);
  });

  it("is never listed as waiting itself once it has been quiet that long", () => {
    const events = [start("busy", "Builder: Busy", T0), ...stuck("old")];
    expect(waitingThreads(events, clock(T0 + 2 * HOUR), limited)).toEqual([]);
  });

  it("still holds its seat while it is only a few minutes quiet", () => {
    const events = [...stuck("old"), start("new", "Builder: New", T0 + 5 * MINUTE)];
    expect(waitingThreads(events, clock(T0 + 6 * MINUTE), limited)).toEqual([
      expect.objectContaining({ sessionName: "Builder: New" }),
    ]);
  });

  it("a thread on your own computer that waits for you keeps its seat, as before", () => {
    const events = [
      start("mine", "Builder: Mine", T0),
      note("mine", "approval_requested", T0 + MINUTE),
      start("new", "Builder: New", T0 + 2 * HOUR),
    ];
    expect(waitingThreads(events, clock(T0 + 2 * HOUR + 5_000), limited)).toEqual([
      expect.objectContaining({ sessionName: "Builder: New" }),
    ]);
  });
});

describe("a thread in line carries its branch, so it can be named", () => {
  it("passes the branch of a thread that was never named", () => {
    const limited: Roster = { ...roster, maxExtras: () => 0 };
    const events = [
      start("a", "Builder: One"),
      note("b", "prompt_received", T0 + 1_000, { role: "builder", branch: "claude/project-thread-abc123" }),
    ];
    expect(waitingThreads(events, clock(T0 + 5_000), limited)).toEqual([
      expect.objectContaining({ sessionId: "b", branch: "claude/project-thread-abc123" }),
    ]);
  });
});
