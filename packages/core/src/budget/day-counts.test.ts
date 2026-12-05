import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { dayCounts, finishedTurns } from "./day-counts.ts";

let n = 0;
const at = (hour: number, minute = 0, day = 5) => new Date(2026, 11, day, hour, minute).toISOString();
function note(type: EventType, agentId: string, when: string, extra: Partial<AgentEvent> = {}): AgentEvent {
  n += 1;
  return {
    eventId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    agentId,
    sessionId: `s-${agentId}`,
    project: "parks-and-recs",
    type,
    occurredAt: when,
    source: "claude_code_hook",
    ...extra,
  };
}

describe("dayCounts", () => {
  it("counts an agent's day: finished turns, tools, projects and minutes worked", () => {
    const events = [
      note("prompt_received", "builder", at(9, 0)),
      note("tool_started", "builder", at(9, 5), { tool: "Edit" }),
      note("tool_started", "builder", at(9, 6), { tool: "Bash" }),
      note("tool_started", "builder", at(9, 7), { tool: "Edit" }),
      note("reply_ready", "builder", at(9, 30)),
      note("prompt_received", "builder", at(14, 0), { project: "website" }),
      note("reply_ready", "builder", at(14, 45), { project: "website" }),
      note("reply_ready", "reviewer", at(10, 0)),
      note("prompt_received", "builder", at(9, 0, 4)),
      note("reply_ready", "builder", at(10, 0, 4)),
    ];

    expect(dayCounts(events, "2026-12-05")).toEqual(
      new Map([
        [
          "builder",
          { turns: 2, tools: ["Edit", "Bash"], projects: ["parks-and-recs", "website"], minutesWorked: 75 },
        ],
        ["reviewer", { turns: 1, tools: [], projects: ["parks-and-recs"], minutesWorked: 0 }],
      ]),
    );
  });

  it("A quiet agent: one with no finished turn today is left out", () => {
    const events = [
      note("prompt_received", "release-keeper", at(9)),
      note("tool_started", "release-keeper", at(9, 1)),
    ];
    expect(dayCounts(events, "2026-12-05").has("release-keeper")).toBe(false);
  });
});

describe("finishedTurns", () => {
  it("lists each finished turn with its agent and time", () => {
    const events = [note("reply_ready", "builder", at(9)), note("tool_started", "builder", at(10))];
    expect(finishedTurns(events)).toEqual([{ agentId: "builder", at: new Date(2026, 11, 5, 9).getTime() }]);
  });
});
