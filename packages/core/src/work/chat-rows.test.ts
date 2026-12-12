import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveLoneRows } from "./features.ts";
import { deriveThreadBoard } from "./thread-board.ts";

const T0 = Date.parse("2026-12-12T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [{ id: "generalist", scheduled: false, kind: "main-session" }];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `chat-${String(counter)}`,
    agentId: "generalist",
    sessionId: "chat-1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

describe("the project chat is not a work thread (fix-thread-names-and-status)", () => {
  const events = [
    note("prompt_received", T0, {
      sessionKind: "chat",
      runsIn: "cloud",
      threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12",
    }),
    note("reply_ready", T0 + 1_000),
  ];

  it("is not a one-step thread row, so it never asks for a role", () => {
    expect(deriveLoneRows(events, clock(T0 + MINUTE), roster)).toEqual([]);
  });

  it("is a row of its own on the board", () => {
    const board = deriveThreadBoard(events, clock(T0 + MINUTE), roster);
    expect(board.chats).toEqual([
      {
        project: "parks-and-recs",
        sessionId: "chat-1",
        threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12",
        since: T0,
      },
    ]);
  });

  it("goes away when the session has ended", () => {
    const ended = [...events, note("session_finished", T0 + 2_000)];
    expect(deriveThreadBoard(ended, clock(T0 + 3_000), roster).chats ?? []).toEqual([]);
  });

  it("leaves a work thread with no role as it was", () => {
    const work = [note("prompt_received", T0, { sessionId: "work-1" })];
    expect(deriveThreadBoard(work, clock(T0 + MINUTE), roster).chats ?? []).toEqual([]);
  });
});
