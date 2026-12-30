import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { ASKED_LINE } from "./asked-line.ts";
import { deriveAgentStates, type Clock, type Roster, type RosterAgent, type SessionState } from "./index.ts";
import { seatEnd } from "./seat-end.ts";
import { REPLY_GRACE_MS, WAIT_FOR_OWNER_MS } from "./work-states.ts";

const T0 = Date.parse("2026-12-29T10:00:00-07:00");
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
function note(sessionId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `ag-${String(counter)}`,
    agentId: "generalist",
    sessionId,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "antigravity_hook",
    ...extra,
  };
}

describe("Antigravity sessions on the shared team (add-antigravity-agent)", () => {
  it("seats an Antigravity Builder on Leo with outsideTool set to Antigravity", () => {
    const states = deriveAgentStates(
      [note("s1", "prompt_received", T0, { role: "builder", model: "gemini-pro" })],
      clock(T0 + 1_000),
      roster,
    );
    const leo = states.find((a) => a.agentId === "builder");
    expect(leo).toMatchObject({
      agentId: "builder",
      state: "thinking",
      model: "gemini-pro",
      outsideTool: "Antigravity",
    });
  });

  it("seats two parallel Antigravity Builders on Leo and a distinct extra teammate, both marked Antigravity", () => {
    const states = deriveAgentStates(
      [
        note("s1", "prompt_received", T0, { role: "builder" }),
        note("s2", "prompt_received", T0 + 1_000, { role: "builder" }),
      ],
      clock(T0 + 2_000),
      roster,
    );
    const leo = states.find((a) => a.agentId === "builder");
    const extra = states.find((a) => a.extra !== undefined);
    expect(leo?.outsideTool).toBe("Antigravity");
    expect(extra).toBeDefined();
    expect(extra?.agentId).not.toBe("builder");
    expect(extra?.extra?.skill).toBe("builder");
    expect(extra?.outsideTool).toBe("Antigravity");
  });

  it("keeps Claude Code and Antigravity Builders on separate desks with their own outsideTool", () => {
    const states = deriveAgentStates(
      [
        note("claude-1", "prompt_received", T0, { source: "claude_code_hook", role: "builder" }),
        note("ag-1", "prompt_received", T0 + 1_000, { source: "antigravity_hook", role: "builder" }),
      ],
      clock(T0 + 2_000),
      roster,
    );
    const leo = states.find((a) => a.agentId === "builder");
    const extra = states.find((a) => a.extra !== undefined);
    expect(leo?.outsideTool).toBeUndefined();
    expect(extra?.outsideTool).toBe("Antigravity");
    expect(extra?.extra?.skill).toBe("builder");
  });

  it("clears outsideTool when Leo finishes an Antigravity session and next runs Claude Code", () => {
    const states = deriveAgentStates(
      [
        note("ag-1", "prompt_received", T0, { role: "builder" }),
        note("ag-1", "session_finished", T0 + MINUTE, { role: "builder" }),
        note("claude-2", "prompt_received", T0 + 2 * MINUTE, { source: "claude_code_hook", role: "builder" }),
      ],
      clock(T0 + 3 * MINUTE),
      roster,
    );
    const leo = states.find((a) => a.agentId === "builder");
    expect(leo?.state).toBe("thinking");
    expect(leo?.outsideTool).toBeUndefined();
  });

  it("holds an untagged Antigravity session on Sam with roleMissing and outsideTool", () => {
    const states = deriveAgentStates([note("ag-untagged", "prompt_received", T0)], clock(T0 + 1_000), roster);
    const sam = states.find((a) => a.agentId === "generalist");
    expect(sam).toMatchObject({
      agentId: "generalist",
      state: "thinking",
      roleMissing: true,
      outsideTool: "Antigravity",
    });
  });

  it("moves to Needs you when Antigravity uses ask_question and ends its turn, and clears on answer", () => {
    const events = [
      note("ag-q", "prompt_received", T0, { role: "builder" }),
      note("ag-q", "tool_started", T0 + 1_000, { tool: "ask_question" }),
      note("ag-q", "reply_ready", T0 + 2_000),
    ];
    const waiting = deriveAgentStates(events, clock(T0 + 3_000), roster).find((a) => a.agentId === "builder");
    expect(waiting).toMatchObject({ state: "blocked", statusLine: ASKED_LINE });

    const answered = deriveAgentStates(
      [...events, note("ag-q", "prompt_received", T0 + 5_000)],
      clock(T0 + 6_000),
      roster,
    ).find((a) => a.agentId === "builder");
    expect(answered?.state).toBe("thinking");
  });

  it("keeps an ordinary Antigravity reply as replied", () => {
    const states = deriveAgentStates(
      [
        note("ag-r", "prompt_received", T0, { role: "builder" }),
        note("ag-r", "tool_started", T0 + 1_000, { tool: "read_file" }),
        note("ag-r", "reply_ready", T0 + 2_000),
      ],
      clock(T0 + 3_000),
      roster,
    );
    expect(states.find((a) => a.agentId === "builder")?.state).toBe("replied");
  });

  it("releases an Antigravity teammate seat after REPLY_GRACE_MS on a plain reply, not on a question", () => {
    const base: SessionState = {
      agentId: "generalist",
      sessionId: "ag-grace",
      project: "parks-and-recs",
      source: "antigravity_hook",
      state: "replied",
      lastEventAt: T0,
      stateSince: T0,
      sessionSince: T0,
    };
    expect(seatEnd(base)).toBe(T0 + REPLY_GRACE_MS);
    expect(seatEnd({ ...base, statusLine: ASKED_LINE, state: "blocked" })).toBe(T0 + WAIT_FOR_OWNER_MS);
  });
});
