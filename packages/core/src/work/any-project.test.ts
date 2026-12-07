import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { deriveAgentStates, type Clock, type Roster, type RosterAgent } from "../state/index.ts";

const T0 = Date.parse("2026-12-07T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
const note = (project: string, sessionId: string, type: EventType, at: number, extra = {}): AgentEvent => {
  counter += 1;
  return {
    eventId: `any-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project,
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
};
const shown = (events: AgentEvent[], now: number) => deriveAgentStates(events, clock(now), roster);
const on = (events: AgentEvent[], now: number, id: string) =>
  shown(events, now).find((a) => a.agentId === id);

describe("the same teammates in every project (work-pipeline)", () => {
  it("uses a free teammate for work in a second project, showing that project", () => {
    const events = [
      note("parks-and-recs", "a", "prompt_received", T0, { workKind: "feat", feature: "x" }),
      note("parks-and-recs", "a", "session_finished", T0 + 60_000),
      note("mobile-app", "b", "prompt_received", T0 + 120_000, { workKind: "feat", feature: "y" }),
    ];
    expect(on(events, T0 + 130_000, "builder")).toMatchObject({ project: "mobile-app", feature: "y" });
  });

  it("sends work to the next free teammate when the fitting one is busy in another project", () => {
    const events = [
      note("parks-and-recs", "a", "prompt_received", T0, { workKind: "feat", feature: "x" }),
      note("mobile-app", "b", "prompt_received", T0 + 1_000, { workKind: "feat", feature: "y" }),
    ];
    expect(on(events, T0 + 5_000, "builder")?.project).toBe("parks-and-recs");
    expect(on(events, T0 + 5_000, "generalist")?.project).toBe("mobile-app");
  });

  it("adds an extra teammate only when every regular teammate is busy, whatever their projects", () => {
    const events = ["p1", "p2", "p3", "p4"].map((project, i) =>
      note(project, `s${String(i)}`, "prompt_received", T0 + i * 1_000),
    );
    const extras = shown(events, T0 + 10_000).filter((a) => a.extra !== undefined);
    expect(extras).toHaveLength(1);
    expect(extras[0]?.project).toBe("p4");
  });

  it("seats work with no repository like any other, and shows no feature", () => {
    const events = [note("inbox", "mail", "prompt_received", T0)];
    const seat = shown(events, T0 + 1_000).find((a) => a.state === "thinking");
    expect(seat).toMatchObject({ project: "inbox" });
    expect(seat?.feature).toBeUndefined();
  });
});
