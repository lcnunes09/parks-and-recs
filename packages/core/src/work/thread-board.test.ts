import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveThreadBoard } from "./thread-board.ts";

const T0 = Date.parse("2026-12-08T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
  { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
];
const noExtras: Roster = { agents: () => team, maxExtras: () => 0 };

let counter = 0;
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `board-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

describe("the thread board", () => {
  it("lists a thread waiting for a teammate with its role, project and how long it has waited", () => {
    const events = [
      note("a", "prompt_received", T0, { sessionName: "Reviewer: first" }),
      note("b", "prompt_received", T0 + MINUTE, { sessionName: "Reviewer: second", project: "lakeshore" }),
    ];
    const board = deriveThreadBoard(events, clock(T0 + 15 * MINUTE), noExtras);
    expect(board.waiting).toEqual([
      expect.objectContaining({
        sessionId: "b",
        project: "lakeshore",
        skill: "reviewer",
        since: T0 + MINUTE,
      }),
    ]);
  });

  it("flags the thread that named no role, held on the main teammate", () => {
    const events = [note("g", "prompt_received", T0, { sessionName: "Untitled thread" })];
    const board = deriveThreadBoard(events, clock(T0 + MINUTE), noExtras);
    expect(board.lone).toHaveLength(1);
    expect(board.lone[0]).toMatchObject({ sessionId: "g", teammate: "generalist", roleMissing: true });
  });

  it("does not flag a thread that named a role", () => {
    const events = [note("g", "prompt_received", T0, { sessionName: "Builder: why" })];
    const board = deriveThreadBoard(events, clock(T0 + MINUTE), noExtras);
    expect(board.lone[0]?.roleMissing).toBeUndefined();
    expect(board.waiting).toEqual([]);
  });
});
