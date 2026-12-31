import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import {
  agentStatesFrom,
  applyEvent,
  deriveAgentStates,
  emptyEngineState,
  type Clock,
  type Roster,
  type WorkState,
} from "./index.ts";

// ---------- test helpers (fakes for the injected Clock and Roster) ----------

const T0 = Date.parse("2026-12-04T10:00:00-07:00");
const SECOND = 1_000;
const MINUTE = 60 * SECOND;

const fixedClock = (ms: number): Clock => ({ now: () => new Date(ms) });

const roster: Roster = {
  agents: () => [
    { id: "builder", scheduled: false },
    { id: "reviewer", scheduled: false },
    { id: "inbox-manager", scheduled: true },
  ],
};

let counter = 0;
function event(type: EventType, overrides: Partial<AgentEvent> & { at?: number } = {}): AgentEvent {
  const { at = T0, ...rest } = overrides;
  counter += 1;
  return {
    eventId: `evt-${counter}`,
    agentId: "builder",
    sessionId: "s1",
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    ...rest,
  };
}

function stateOf(agentId: string, events: AgentEvent[], now = T0) {
  const found = deriveAgentStates(events, fixedClock(now), roster).find((a) => a.agentId === agentId);
  if (!found) throw new Error(`no state for ${agentId}`);
  return found;
}

// ---------- work states and starting state ----------

describe("starting state", () => {
  it("is idle for a roster agent with no events", () => {
    expect(stateOf("builder", [])).toEqual({ agentId: "builder", state: "idle" });
  });

  it("is clocked_out for a scheduled agent with no events", () => {
    expect(stateOf("inbox-manager", [])).toEqual({ agentId: "inbox-manager", state: "clocked_out" });
  });

  it("returns one entry per roster agent, in roster order", () => {
    expect(deriveAgentStates([], fixedClock(T0), roster).map((a) => a.agentId)).toEqual([
      "builder",
      "reviewer",
      "inbox-manager",
    ]);
  });
});

// ---------- event-driven transitions (table-driven) ----------

describe("event-driven transitions", () => {
  const table: [EventType, WorkState][] = [
    ["session_started", "idle"],
    ["prompt_received", "thinking"],
    ["tool_started", "calling_tool"],
    ["tool_finished", "thinking"],
    ["needs_attention", "blocked"],
    ["approval_requested", "blocked"],
    ["subagent_started", "handoff"],
    ["subagent_finished", "thinking"],
    ["reply_ready", "replied"],
    ["session_finished", "done"],
    ["scheduled_run_started", "thinking"],
    ["scheduled_run_finished", "clocked_out"],
  ];

  it.each(table)("%s moves the session to %s", (type, expected) => {
    expect(stateOf("builder", [event(type, { tool: "Bash" })]).state).toBe(expected);
  });

  it("covers every event type exactly once", async () => {
    const { EVENT_TYPES } = await import("../events/index.ts");
    expect(table.map(([type]) => type).sort()).toEqual([...EVENT_TYPES].sort());
  });

  it("shows the tool name while calling a tool", () => {
    const events = [event("prompt_received"), event("tool_started", { tool: "Bash", at: T0 + SECOND })];
    expect(stateOf("builder", events, T0 + SECOND)).toEqual({
      agentId: "builder",
      state: "calling_tool",
      project: "parks-and-recs",
      tool: "Bash",
      since: T0 + SECOND,
      sessionSince: T0,
      lastHeardAt: T0 + SECOND,
    });
  });

  it("does not carry the tool name into other states", () => {
    const events = [
      event("tool_started", { tool: "Bash" }),
      event("tool_finished", { tool: "Bash", at: T0 + SECOND }),
    ];
    expect(stateOf("builder", events, T0 + SECOND)).toEqual({
      agentId: "builder",
      state: "thinking",
      project: "parks-and-recs",
      since: T0 + SECOND,
      sessionSince: T0,
      lastHeardAt: T0 + SECOND,
    });
  });

  it("blocks while waiting for permission, then resumes on tool_started", () => {
    const blocked = [event("prompt_received"), event("approval_requested", { at: T0 + SECOND })];
    expect(stateOf("builder", blocked, T0 + SECOND).state).toBe("blocked");
    const resumed = [...blocked, event("tool_started", { tool: "Edit", at: T0 + 2 * SECOND })];
    expect(stateOf("builder", resumed, T0 + 2 * SECOND).state).toBe("calling_tool");
  });
});

// ---------- scheduled shifts ----------

describe("scheduled shifts", () => {
  const shift = (type: EventType, at: number) =>
    event(type, { agentId: "inbox-manager", sessionId: "promo-sweep", source: "scheduled_task", at });

  it("a run start moves the scheduled agent to thinking", () => {
    expect(stateOf("inbox-manager", [shift("scheduled_run_started", T0)]).state).toBe("thinking");
  });

  it("a run finish clocks the scheduled agent out", () => {
    const events = [shift("scheduled_run_started", T0), shift("scheduled_run_finished", T0 + MINUTE)];
    expect(stateOf("inbox-manager", events, T0 + MINUTE).state).toBe("clocked_out");
  });
});

// ---------- quiet periods (fake clock, no waiting) ----------

describe("quiet periods", () => {
  it("thinking goes idle after 5 minutes without events", () => {
    const events = [event("prompt_received")];
    expect(stateOf("builder", events, T0 + 5 * MINUTE - 1).state).toBe("thinking");
    expect(stateOf("builder", events, T0 + 5 * MINUTE).state).toBe("idle");
  });

  it("handoff goes idle after 5 minutes without events", () => {
    expect(stateOf("builder", [event("subagent_started")], T0 + 5 * MINUTE).state).toBe("idle");
  });

  it("calling_tool is still visible at 20 minutes and goes idle at 30", () => {
    const events = [event("tool_started", { tool: "Bash" })];
    expect(stateOf("builder", events, T0 + 20 * MINUTE).state).toBe("calling_tool");
    expect(stateOf("builder", events, T0 + 30 * MINUTE).state).toBe("idle");
  });

  it("on your computer, a tool with no news for 20 minutes is still visible (cloud-status-in-real-time)", () => {
    const events = [event("tool_started", { tool: "Bash", runsIn: "terminal" })];
    expect(stateOf("builder", events, T0 + 20 * MINUTE).state).toBe("calling_tool");
  });

  it("in the cloud, a tool with no news goes idle after 10 minutes, thinking after 5 as everywhere", () => {
    const tool = [event("tool_started", { tool: "Bash", runsIn: "cloud" })];
    expect(stateOf("builder", tool, T0 + 10 * MINUTE - 1).state).toBe("calling_tool");
    expect(stateOf("builder", tool, T0 + 10 * MINUTE).state).toBe("idle");
    const thinking = [event("prompt_received", { runsIn: "cloud" })];
    expect(stateOf("builder", thinking, T0 + 5 * MINUTE).state).toBe("idle");
  });

  it("a cloud session shown idle comes back at once with its next note", () => {
    const events = [
      event("tool_started", { tool: "Bash", runsIn: "cloud" }),
      event("tool_finished", { runsIn: "cloud", at: T0 + 12 * MINUTE }),
    ];
    expect(stateOf("builder", events, T0 + 12 * MINUTE).state).toBe("thinking");
  });

  it("done goes idle after 60 seconds", () => {
    const events = [event("session_finished")];
    expect(stateOf("builder", events, T0 + 59 * SECOND).state).toBe("done");
    expect(stateOf("builder", events, T0 + 60 * SECOND).state).toBe("idle");
  });

  it("A reply is not the end: replied waits for you for 8 hours, then goes idle", () => {
    const events = [event("reply_ready")];
    expect(stateOf("builder", events, T0 + 8 * 60 * MINUTE - 1).state).toBe("replied");
    expect(stateOf("builder", events, T0 + 8 * 60 * MINUTE).state).toBe("idle");
  });

  it("You answer it: your next prompt moves a replied agent back to thinking", () => {
    const events = [event("reply_ready"), event("prompt_received", { at: T0 + MINUTE })];
    expect(stateOf("builder", events, T0 + MINUTE).state).toBe("thinking");
  });

  it("blocked never changes because of time alone", () => {
    expect(stateOf("builder", [event("approval_requested")], T0 + 2 * 60 * MINUTE).state).toBe("blocked");
  });
});

// ---------- one displayed state per agent ----------

describe("one displayed state per agent", () => {
  it("blocked in one project wins over calling_tool in another, with that project", () => {
    const events = [
      event("tool_started", { sessionId: "s-mobile", project: "mobile-app", tool: "Bash" }),
      event("approval_requested", { sessionId: "s-parks", project: "parks-and-recs" }),
    ];
    expect(stateOf("builder", events)).toEqual({
      agentId: "builder",
      state: "blocked",
      project: "parks-and-recs",
      since: T0,
      sessionSince: T0,
      lastHeardAt: T0,
    });
  });

  it("follows the priority order blocked > calling_tool > thinking > handoff > replied > done > idle > clocked_out", () => {
    const order: [EventType, WorkState][] = [
      ["scheduled_run_finished", "clocked_out"],
      ["session_started", "idle"],
      ["session_finished", "done"],
      ["reply_ready", "replied"],
      ["subagent_started", "handoff"],
      ["prompt_received", "thinking"],
      ["tool_started", "calling_tool"],
      ["needs_attention", "blocked"],
    ];
    const events: AgentEvent[] = [];
    for (const [i, [type, expected]] of order.entries()) {
      events.push(event(type, { sessionId: `s${i}`, tool: "Bash" }));
      expect(stateOf("builder", events).state).toBe(expected);
    }
  });

  it("keeps other agents independent", () => {
    const events = [
      event("approval_requested"),
      event("prompt_received", { agentId: "reviewer", sessionId: "r1" }),
    ];
    expect(stateOf("reviewer", events).state).toBe("thinking");
  });

  it("ignores events for agents that are not on the roster", () => {
    const states = deriveAgentStates(
      [event("prompt_received", { agentId: "stranger" })],
      fixedClock(T0),
      roster,
    );
    expect(states.map((s) => s.agentId)).not.toContain("stranger");
  });
});

// ---------- duplicates and late events ----------

describe("duplicate and late events", () => {
  it("ignores a second copy of the same event id", () => {
    const first = event("prompt_received");
    const once = applyEvent(emptyEngineState(), first);
    const twice = applyEvent(once, { ...first, type: "approval_requested" });
    expect(twice).toBe(once);
  });

  it("does not rewind a done session when an older tool_started arrives", () => {
    const events = [
      event("session_finished", { at: T0 + MINUTE }),
      event("tool_started", { tool: "Bash", at: T0 }),
    ];
    expect(stateOf("builder", events, T0 + MINUTE).state).toBe("done");
  });

  it("applies events with the same time in arrival order", () => {
    const events = [event("prompt_received"), event("tool_started", { tool: "Read" })];
    expect(stateOf("builder", events).state).toBe("calling_tool");
  });

  it("Same moment, the end wins: Replied is not undone by a 'tool finished' with the same time", () => {
    const events = [event("reply_ready"), event("tool_finished")];
    expect(stateOf("builder", events).state).toBe("replied");
  });

  it("Same moment, the end wins: a finished session stays done when a tool note with the same time arrives late", () => {
    const events = [event("session_finished"), event("tool_started", { tool: "Bash" })];
    expect(stateOf("builder", events).state).toBe("done");
  });

  it("the end does not block what truly comes next: your next prompt at the same moment still starts thinking", () => {
    const events = [event("reply_ready"), event("prompt_received")];
    expect(stateOf("builder", events).state).toBe("thinking");
  });

  it("a tool note a moment AFTER Replied still applies (only the same moment is protected)", () => {
    const events = [event("reply_ready"), event("tool_finished", { at: T0 + 1 })];
    expect(stateOf("builder", events, T0 + 1).state).toBe("thinking");
  });
});

// ---------- purity ----------

describe("purity", () => {
  it("applyEvent does not modify the state it was given", () => {
    const before = emptyEngineState();
    applyEvent(before, event("prompt_received"));
    expect(before.sessions.size).toBe(0);
    expect(before.seenEventIds.size).toBe(0);
  });
});

// ---------- incremental projection (used by the server so it never replays all history per note) ----------

describe("agentStatesFrom", () => {
  it("gives the same answer as replaying the events", () => {
    const events = [
      event("session_started", { at: T0 }),
      event("tool_started", { at: T0 + SECOND, tool: "Bash" }),
      event("session_started", { agentId: "reviewer", sessionId: "r1", at: T0 }),
      event("prompt_received", { agentId: "reviewer", sessionId: "r1", at: T0 + 2 * SECOND }),
    ];
    const engine = events.reduce(applyEvent, emptyEngineState());
    const now = T0 + 6 * MINUTE;

    expect(agentStatesFrom(engine, fixedClock(now), roster)).toEqual(
      deriveAgentStates(events, fixedClock(now), roster),
    );
  });
});

// ---------- since when, and the agent's own status line ----------

describe("since when", () => {
  it("is the time the current state started, not the latest note", () => {
    const events = [
      event("prompt_received"),
      event("tool_started", { tool: "Bash", at: T0 + SECOND }),
      event("tool_started", { tool: "Edit", at: T0 + 5 * SECOND }),
    ];
    expect(stateOf("builder", events, T0 + 6 * SECOND).since).toBe(T0 + SECOND);
  });

  it("starts again when the state changes", () => {
    const events = [event("prompt_received"), event("tool_started", { tool: "Bash", at: T0 + SECOND })];
    expect(stateOf("builder", events, T0 + SECOND).since).toBe(T0 + SECOND);
  });

  it("is the moment the quiet period ran out when an agent goes idle by itself", () => {
    const events = [event("prompt_received")];
    const shown = stateOf("builder", events, T0 + 20 * MINUTE);
    expect(shown.state).toBe("idle");
    expect(shown.since).toBe(T0 + 5 * MINUTE);
  });

  it("is the same after replaying the same history", () => {
    const events = [event("prompt_received"), event("needs_attention", { at: T0 + MINUTE })];
    const first = stateOf("builder", events, T0 + 2 * MINUTE);
    const again = stateOf("builder", events, T0 + 2 * MINUTE);
    expect(again).toEqual(first);
  });
});

describe("status line", () => {
  it("shows the agent's own status line while the state lasts", () => {
    const events = [event("tool_started", { tool: "Edit", label: "Reviewing the server change" })];
    expect(stateOf("builder", events).statusLine).toBe("Reviewing the server change");
  });

  it("keeps the line when a later note in the same state has none", () => {
    const events = [
      event("tool_started", { tool: "Edit", label: "Reviewing the server change" }),
      event("tool_started", { tool: "Read", at: T0 + SECOND }),
    ];
    expect(stateOf("builder", events, T0 + SECOND).statusLine).toBe("Reviewing the server change");
  });

  it("drops the line when the state changes", () => {
    const events = [
      event("tool_started", { tool: "Edit", label: "Reviewing the server change" }),
      event("session_finished", { at: T0 + SECOND }),
    ];
    expect(stateOf("builder", events, T0 + SECOND).statusLine).toBeUndefined();
  });

  it("drops the line when the agent goes quiet", () => {
    const events = [event("prompt_received", { label: "Planning the release" })];
    expect(stateOf("builder", events, T0 + 20 * MINUTE).statusLine).toBeUndefined();
  });
});

describe("session facts", () => {
  const usageNote = (latest: string | undefined, part = "main") => ({
    usage: {
      part,
      models: { [latest ?? "claude-sonnet-5-5"]: { input: 1, cacheWrite: 0, cacheRead: 0, output: 1 } },
      ...(latest !== undefined ? { latest } : {}),
    },
  });

  it("The model follows the latest answer: a session that started on Opus and now answers on Sonnet shows Sonnet", () => {
    const events = [
      event("session_started", { model: "claude-opus-5-5" }),
      event("reply_ready", { at: T0 + MINUTE, ...usageNote("claude-sonnet-5-5") }),
    ];
    expect(stateOf("builder", events, T0 + MINUTE).model).toBe("claude-sonnet-5-5");
  });

  it("The model follows the latest answer: a session that moved up to Opus shows Opus", () => {
    const events = [
      event("session_started", { model: "claude-sonnet-5-5" }),
      event("reply_ready", { at: T0 + MINUTE, ...usageNote("claude-opus-5-5") }),
    ];
    expect(stateOf("builder", events, T0 + MINUTE).model).toBe("claude-opus-5-5");
  });

  it("The model follows the latest answer: keeps the start model before any answer, and when a note names none", () => {
    const events = [
      event("session_started", { model: "claude-sonnet-5-5" }),
      event("reply_ready", { at: T0 + MINUTE, ...usageNote(undefined) }),
    ];
    expect(stateOf("builder", events, T0 + MINUTE).model).toBe("claude-sonnet-5-5");
  });

  it("The model follows the latest answer: a helper's model does not change its starter's", () => {
    const events = [
      event("session_started", { model: "claude-sonnet-5-5" }),
      event("subagent_finished", {
        at: T0 + MINUTE,
        helper: "reviewer",
        ...usageNote("claude-haiku-5-5", "ag_1"),
      }),
    ];
    expect(stateOf("builder", events, T0 + MINUTE).model).toBe("claude-sonnet-5-5");
  });

  it("Which model: keeps the model, place and name from the start of the session through later notes", () => {
    const events = [
      event("session_started", { model: "claude-opus-5", runsIn: "terminal", sessionName: "Fix login" }),
      event("prompt_received", { at: T0 + MINUTE }),
    ];
    const shown = stateOf("builder", events, T0 + MINUTE);

    expect([shown.model, shown.runsIn, shown.sessionName]).toEqual([
      "claude-opus-5",
      "terminal",
      "Fix login",
    ]);
  });

  it("follows a newer fact, such as Remote Control connecting part-way through", () => {
    const events = [
      event("session_started", { runsIn: "terminal" }),
      event("prompt_received", { at: T0 + MINUTE, runsIn: "remote-control" }),
    ];
    expect(stateOf("builder", events, T0 + MINUTE).runsIn).toBe("remote-control");
  });

  it("keeps the topic of the latest prompt only, and a prompt without one clears it", () => {
    const first = [
      event("prompt_received", { topic: "Fix the sofa" }),
      event("tool_started", { at: T0 + 1 }),
    ];
    expect(stateOf("builder", first, T0 + 1).topic).toBe("Fix the sofa");

    const cleared = [...first, event("prompt_received", { at: T0 + 2 })];
    expect(stateOf("builder", cleared, T0 + 2).topic).toBeUndefined();
  });

  it("keeps firstTopic sticky across follow-up prompts even when topic changes or clears", () => {
    const events = [
      event("prompt_received", { at: T0, topic: "Fix login button" }),
      event("tool_started", { at: T0 + 1 }),
      event("prompt_received", { at: T0 + 2, topic: "WOW thanks!" }),
      event("prompt_received", { at: T0 + 3 }),
    ];
    const sessionAfter = (slice: AgentEvent[]) =>
      [...slice.reduce(applyEvent, emptyEngineState()).sessions.values()][0];

    const afterFirst = sessionAfter(events.slice(0, 2));
    expect(afterFirst?.firstTopic).toBe("Fix login button");
    expect(afterFirst?.topic).toBe("Fix login button");

    const afterFollowUp = sessionAfter(events.slice(0, 3));
    expect(afterFollowUp?.firstTopic).toBe("Fix login button");
    expect(afterFollowUp?.topic).toBe("WOW thanks!");

    const afterEmptyPrompt = sessionAfter(events);
    expect(afterEmptyPrompt?.firstTopic).toBe("Fix login button");
    expect(afterEmptyPrompt?.topic).toBeUndefined();
  });

  it("sets firstTopic from the first non-empty topic if earlier prompts had none", () => {
    const events = [
      event("prompt_received", { at: T0 }),
      event("prompt_received", { at: T0 + 1, topic: "" }),
      event("prompt_received", { at: T0 + 2, topic: "Ship hire cards" }),
      event("prompt_received", { at: T0 + 3, topic: "Nice work!" }),
    ];
    const sessionAfter = (slice: AgentEvent[]) =>
      [...slice.reduce(applyEvent, emptyEngineState()).sessions.values()][0];

    expect(sessionAfter(events.slice(0, 2))?.firstTopic).toBeUndefined();
    const after = sessionAfter(events);
    expect(after?.firstTopic).toBe("Ship hire cards");
    expect(after?.topic).toBe("Nice work!");
  });

  it("Two sessions told apart: shows the facts of the session that decided the state", () => {
    const events = [
      event("session_started", { sessionId: "a", sessionName: "Fix login" }),
      event("approval_requested", { sessionId: "b", sessionName: "Hunger PR", at: T0 + 1 }),
    ];
    expect(stateOf("builder", events, T0 + 1).sessionName).toBe("Hunger PR");
  });

  it("says how long the session has been going: from its first note", () => {
    const events = [event("session_started"), event("tool_started", { at: T0 + 5 * MINUTE })];
    expect(stateOf("builder", events, T0 + 5 * MINUTE).sessionSince).toBe(T0);
  });
});

describe("one office on all your computers", () => {
  it("Runs on Laptop: keeps which computer a session runs on", () => {
    const events = [event("tool_started", { tool: "Edit", device: "Laptop" })];
    expect(stateOf("builder", events).device).toBe("Laptop");
  });

  it("One agent on two computers: the most urgent session decides, and every computer's session is listed", () => {
    const events = [
      event("tool_started", { sessionId: "on-laptop", tool: "Edit", device: "Laptop" }),
      event("approval_requested", { sessionId: "here", tool: "Bash", at: T0 + SECOND }),
    ];
    const shown = stateOf("builder", events, T0 + SECOND);

    expect(shown.state).toBe("blocked");
    expect(shown.device).toBeUndefined();
    expect(shown.places).toEqual([{ state: "blocked" }, { device: "Laptop", state: "calling_tool" }]);
  });

  it("lists nothing extra when all the agent's work is on one computer, or the other session is free", () => {
    const oneComputer = [
      event("tool_started", { sessionId: "a", device: "Laptop" }),
      event("approval_requested", { sessionId: "b", device: "Laptop", at: T0 + 1 }),
    ];
    expect(stateOf("builder", oneComputer, T0 + 1).places).toBeUndefined();

    const otherFree = [
      event("tool_started", { sessionId: "a", device: "Laptop" }),
      event("session_finished", { sessionId: "b", at: T0 + 1 }),
    ];
    expect(stateOf("builder", otherFree, T0 + 1).places).toBeUndefined();
  });
});

describe("harness facts (harness in the office)", () => {
  it("last heard: the latest note from any of the agent's sessions, and nothing before the first", () => {
    const events = [
      event("prompt_received", { at: T0 }),
      event("prompt_received", { sessionId: "s2", at: T0 + 5 * MINUTE }),
      event("reply_ready", { at: T0 + 2 * MINUTE }),
    ];

    expect(stateOf("builder", events, T0 + 10 * MINUTE).lastHeardAt).toBe(T0 + 5 * MINUTE);
    expect(stateOf("reviewer", events).lastHeardAt).toBeUndefined();
  });

  it("permission mode: from the latest note that had one; a note without one keeps it", () => {
    const events = [
      event("session_started", { permissionMode: "plan", at: T0 }),
      event("prompt_received", { permissionMode: "acceptEdits", at: T0 + MINUTE }),
      event("tool_started", { tool: "Edit", at: T0 + 2 * MINUTE }),
    ];

    expect(stateOf("builder", events, T0 + 3 * MINUTE).permissionMode).toBe("acceptEdits");
    expect(stateOf("reviewer", events).permissionMode).toBeUndefined();
  });

  it("permission mode across sessions: the session heard from last wins", () => {
    const events = [
      event("prompt_received", { permissionMode: "plan", at: T0 + 2 * MINUTE }),
      event("prompt_received", { sessionId: "s2", permissionMode: "auto", at: T0 + MINUTE }),
    ];

    expect(stateOf("builder", events, T0 + 3 * MINUTE).permissionMode).toBe("plan");
  });

  it("Hand-off: the helper knows who started it until the hand-off finishes", () => {
    const started = [
      event("subagent_started", { agentId: "builder", helper: "reviewer", at: T0 }),
      event("tool_started", { agentId: "reviewer", sessionId: "s1", tool: "Read", at: T0 + SECOND }),
    ];
    expect(stateOf("reviewer", started, T0 + 2 * SECOND).helperOf).toBe("builder");
    expect(stateOf("builder", started, T0 + 2 * SECOND).helperOf).toBeUndefined();

    const finished = [...started, event("subagent_finished", { helper: "reviewer", at: T0 + MINUTE })];
    expect(stateOf("reviewer", finished, T0 + MINUTE).helperOf).toBeUndefined();
  });

  it("a hand-off without a named helper (one not on the roster) starts nobody", () => {
    const events = [event("subagent_started", { at: T0 })];

    expect(stateOf("reviewer", events).helperOf).toBeUndefined();
  });
});

describe("gates", () => {
  it("Stopped at a gate: keeps the tool the agent wants to use while it waits for you, and drops it after", () => {
    const waiting = [event("approval_requested", { tool: "Bash" })];
    expect(stateOf("builder", waiting)).toMatchObject({ state: "blocked", tool: "Bash" });

    const passed = [...waiting, event("tool_finished", { tool: "Bash", at: T0 + SECOND })];
    expect(stateOf("builder", passed, T0 + SECOND).tool).toBeUndefined();
  });
});

// ---------- show-questions-in-needs-you ----------

describe("asking the owner a question", () => {
  const CARD = "mcp__hearthbot__request_decision";
  const end = (events: AgentEvent[], now = T0 + 60 * SECOND) => stateOf("builder", events, now);

  it("shows Needs you when a turn used a decision card, then a reply tool, then ended", () => {
    const state = end([
      event("prompt_received", { at: T0 }),
      event("tool_started", { at: T0 + 1 * SECOND, tool: CARD }),
      event("tool_finished", { at: T0 + 2 * SECOND, tool: CARD }),
      event("tool_started", { at: T0 + 3 * SECOND, tool: "mcp__hearthbot__post_message" }),
      event("tool_finished", { at: T0 + 4 * SECOND, tool: "mcp__hearthbot__post_message" }),
      event("reply_ready", { at: T0 + 5 * SECOND }),
    ]);
    expect(state.state).toBe("blocked");
    expect(state.statusLine).toBe("Asked you a question");
  });

  it("counts Claude's question tool too", () => {
    const state = end([
      event("tool_started", { at: T0 + 1 * SECOND, tool: "AskUserQuestion" }),
      event("reply_ready", { at: T0 + 2 * SECOND }),
    ]);
    expect(state.state).toBe("blocked");
  });

  it("clears when her answer arrives as a new prompt", () => {
    const state = end([
      event("tool_started", { at: T0 + 1 * SECOND, tool: CARD }),
      event("reply_ready", { at: T0 + 2 * SECOND }),
      event("prompt_received", { at: T0 + 3 * SECOND }),
    ]);
    expect(state.state).toBe("thinking");
  });

  it("keeps an ordinary turn as replied", () => {
    const state = end([
      event("tool_started", { at: T0 + 1 * SECOND, tool: "Bash" }),
      event("reply_ready", { at: T0 + 2 * SECOND }),
    ]);
    expect(state.state).toBe("replied");
  });

  it("remembers the question for one turn only", () => {
    const state = end([
      event("tool_started", { at: T0 + 1 * SECOND, tool: CARD }),
      event("reply_ready", { at: T0 + 2 * SECOND }),
      event("prompt_received", { at: T0 + 3 * SECOND }),
      event("reply_ready", { at: T0 + 4 * SECOND }),
    ]);
    expect(state.state).toBe("replied");
  });

  it("does not count until the turn ends", () => {
    const state = end([
      event("tool_started", { at: T0 + 1 * SECOND, tool: CARD }),
      event("tool_started", { at: T0 + 2 * SECOND, tool: "Bash" }),
    ]);
    expect(state.state).toBe("calling_tool");
  });

  it("keeps waiting when a late middle note carries the same moment as the end", () => {
    const state = end([
      event("tool_started", { at: T0 + 1 * SECOND, tool: CARD }),
      event("reply_ready", { at: T0 + 2 * SECOND }),
      event("tool_finished", { at: T0 + 2 * SECOND, tool: CARD }),
    ]);
    expect(state.state).toBe("blocked");
  });

  it("still waits for you 10 hours later", () => {
    const state = end(
      [
        event("tool_started", { at: T0 + 1 * SECOND, tool: CARD }),
        event("reply_ready", { at: T0 + 2 * SECOND }),
      ],
      T0 + 10 * 60 * MINUTE,
    );
    expect(state.state).toBe("blocked");
  });
});
