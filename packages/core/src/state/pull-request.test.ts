import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { applyEvent, deriveAgentStates, emptyEngineState, type Clock, type Roster } from "./index.ts";

const T0 = Date.parse("2026-12-07T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = { agents: () => [{ id: "generalist", scheduled: false, kind: "main-session" }] };

let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId: "generalist",
    sessionId: "session-1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

const sam = (events: AgentEvent[], now: number) =>
  deriveAgentStates(events, clock(now), roster).find((a) => a.agentId === "generalist");

describe("the pull request a session opened (spec: show-me-opens-pr-or-thread)", () => {
  it("is kept from the note that named it, for every later note of the session", () => {
    const events = [
      note("tool_finished", T0, { tool: "Bash", pullRequest: "lcnunes09/parks-and-recs#246" }),
      note("reply_ready", T0 + 1_000),
    ];
    expect(sam(events, T0 + 1_000)?.pullRequest).toBe("lcnunes09/parks-and-recs#246");
  });

  it("uses the newer one when the session opens another", () => {
    const events = [
      note("tool_finished", T0, { pullRequest: "lcnunes09/parks-and-recs#246" }),
      note("tool_finished", T0 + 1_000, { pullRequest: "lcnunes09/parks-and-recs#247" }),
      note("reply_ready", T0 + 2_000),
    ];
    expect(sam(events, T0 + 2_000)?.pullRequest).toBe("lcnunes09/parks-and-recs#247");
  });

  it("is known for a session on your own computer too, not only the cloud", () => {
    const events = [note("reply_ready", T0, { runsIn: "terminal", pullRequest: "a/b#7" })];
    expect(sam(events, T0)?.pullRequest).toBe("a/b#7");
  });

  it("is absent when no note named one", () => {
    expect(sam([note("reply_ready", T0)], T0)?.pullRequest).toBeUndefined();
  });
});

describe("the pull requests a session reported (spec: show-one-line-per-pull-request)", () => {
  const reported = (events: AgentEvent[]) => {
    let engine = emptyEngineState();
    for (const e of events) engine = applyEvent(engine, e);
    return [...engine.sessions.values()][0]?.pullRequests;
  };

  it("remembers every pull request the thread reported, oldest first, and still names the newest", () => {
    const events = [
      note("tool_finished", T0, { pullRequest: "a/b#1" }),
      note("tool_finished", T0 + 1_000, { pullRequest: "a/b#2" }),
      note("reply_ready", T0 + 2_000),
    ];
    expect(reported(events)).toEqual(["a/b#1", "a/b#2"]);
    expect(sam(events, T0 + 2_000)?.pullRequest).toBe("a/b#2");
  });

  it("keeps the five newest", () => {
    const events = [1, 2, 3, 4, 5, 6].map((n) =>
      note("tool_finished", T0 + n, { pullRequest: `a/b#${String(n)}` }),
    );
    expect(reported(events)).toEqual(["a/b#2", "a/b#3", "a/b#4", "a/b#5", "a/b#6"]);
  });

  it("remembers a repeated report once", () => {
    const events = [
      note("tool_finished", T0, { pullRequest: "a/b#1" }),
      note("tool_finished", T0 + 1, { pullRequest: "a/b#1" }),
    ];
    expect(reported(events)).toEqual(["a/b#1"]);
  });

  it("keeps an address carried over from before the list existed as the first entry", () => {
    const first = applyEvent(emptyEngineState(), note("tool_finished", T0, { pullRequest: "a/b#1" }));
    const [key, old] = [...first.sessions.entries()][0] as [
      string,
      NonNullable<ReturnType<typeof first.sessions.get>>,
    ];
    const { pullRequests: _dropped, ...legacy } = old;
    const carried = { ...first, sessions: new Map([[key, legacy]]) };
    const next = applyEvent(carried, note("tool_finished", T0 + 1, { pullRequest: "a/b#2" }));
    expect([...next.sessions.values()][0]?.pullRequests).toEqual(["a/b#1", "a/b#2"]);
  });

  it("is on the teammate's row too, for the Board", () => {
    const events = [
      note("tool_finished", T0, { pullRequest: "a/b#1" }),
      note("tool_finished", T0 + 1, { pullRequest: "a/b#2" }),
    ];
    expect(sam(events, T0 + 2)?.pullRequests).toEqual(["a/b#1", "a/b#2"]);
  });

  it("has none when no note named one", () => {
    expect(reported([note("reply_ready", T0)])).toBeUndefined();
  });
});
