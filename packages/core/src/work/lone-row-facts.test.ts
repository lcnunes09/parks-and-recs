import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import type { Clock, Roster, RosterAgent } from "../state/index.ts";
import { deriveLoneRows } from "./features.ts";

const T0 = Date.parse("2026-12-08T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const team: RosterAgent[] = [
  { id: "generalist", scheduled: false, kind: "main-session" },
  { id: "builder", scheduled: false, kind: "claude-code-subagent" },
];
const roster: Roster = { agents: () => team };

let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `lone-${String(counter)}`,
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

describe("a thread with no feature carries what its row shows", () => {
  it("names the thread without its role tag", () => {
    const events = [note("prompt_received", T0, { sessionName: "Builder: fix the typo" })];
    const [row] = deriveLoneRows(events, clock(T0 + MINUTE), roster);
    expect(row?.title).toBe("fix the typo");
  });

  it("keeps a title that has no role tag as it is", () => {
    const events = [note("prompt_received", T0, { sessionName: "Look into mail" })];
    expect(deriveLoneRows(events, clock(T0 + MINUTE), roster)[0]?.title).toBe("Look into mail");
  });

  it("has no title when the thread was never named", () => {
    const events = [note("prompt_received", T0)];
    expect(deriveLoneRows(events, clock(T0 + MINUTE), roster)[0]?.title).toBeUndefined();
  });

  it("carries the pull request the thread opened", () => {
    const events = [note("prompt_received", T0, { pullRequest: "lcnunes09/parks-and-recs#9" })];
    expect(deriveLoneRows(events, clock(T0 + MINUTE), roster)[0]?.pullRequest).toBe(
      "lcnunes09/parks-and-recs#9",
    );
  });

  it("has no pull request when the thread opened none", () => {
    const events = [note("prompt_received", T0)];
    expect(deriveLoneRows(events, clock(T0 + MINUTE), roster)[0]?.pullRequest).toBeUndefined();
  });
});
