import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { ASKED_LINE, deriveAgentStates, type Clock, type Roster } from "./index.ts";

/*
 * A thread may put a decision card in front of the owner and keep working on its recommended choice while it waits.
 * The card stays open until the owner answers, so the row must keep saying so (cloud-question-missing-from-office).
 */
const T0 = Date.parse("2026-12-20T10:00:00-07:00");
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = { agents: () => [{ id: "builder", scheduled: false, kind: "main-session" }] };
const CARD = "mcp__hearthbot__request_decision";

let counter = 0;
function note(type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `open-ask-${String(counter)}`,
    agentId: "builder",
    sessionId: "s1",
    project: "next-game",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    runsIn: "cloud",
    ...extra,
  };
}
const shown = (events: AgentEvent[], now: number) =>
  deriveAgentStates(events, clock(now), roster).find((a) => a.agentId === "builder");

const withCard = (): AgentEvent[] => [
  note("prompt_received", T0),
  note("tool_started", T0 + 1_000, { tool: CARD }),
  note("tool_finished", T0 + 2_000, { tool: CARD }),
];

describe("a decision card that is still open while the thread keeps working", () => {
  it("keeps saying it asked you when the thread starts a command after the card", () => {
    const events = [...withCard(), note("tool_started", T0 + 3_000, { tool: "Bash" })];
    const row = shown(events, T0 + 4_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });

  it("keeps saying it after that command finishes and the thread thinks again", () => {
    const events = [
      ...withCard(),
      note("tool_started", T0 + 3_000, { tool: "Bash" }),
      note("tool_finished", T0 + 4_000, { tool: "Bash" }),
      note("tool_started", T0 + 5_000, { tool: "Edit" }),
    ];
    const row = shown(events, T0 + 6_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });

  it("keeps saying it when the thread hands work to a helper", () => {
    const events = [...withCard(), note("subagent_started", T0 + 3_000)];
    expect(shown(events, T0 + 4_000)?.state).toBe("blocked");
  });

  it("is not turned into a plain reply by a message the thread posts after the card", () => {
    const events = [
      ...withCard(),
      note("tool_finished", T0 + 3_000, { tool: "mcp__hearthbot__post_message" }),
    ];
    const row = shown(events, T0 + 4_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });

  it("stays asked when the turn ends", () => {
    const events = [
      ...withCard(),
      note("tool_started", T0 + 3_000, { tool: "Bash" }),
      note("reply_ready", T0 + 4_000),
    ];
    const row = shown(events, T0 + 5_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });

  it("does not time out into idle while the card is open", () => {
    const events = [...withCard(), note("tool_started", T0 + 3_000, { tool: "Bash" })];
    expect(shown(events, T0 + 20 * 60_000)?.state).toBe("blocked");
  });

  it("goes back to working once you answer (your next message)", () => {
    const events = [
      ...withCard(),
      note("tool_started", T0 + 3_000, { tool: "Bash" }),
      note("prompt_received", T0 + 10_000),
      note("tool_started", T0 + 11_000, { tool: "Bash" }),
    ];
    expect(shown(events, T0 + 12_000)?.state).toBe("calling_tool");
  });

  it("does not claim a question when no card was posted", () => {
    const events = [note("prompt_received", T0), note("tool_started", T0 + 1_000, { tool: "Bash" })];
    expect(shown(events, T0 + 2_000)?.state).toBe("calling_tool");
  });

  it("names no tool on the kept question, so the row never reads as running a command", () => {
    const events = [...withCard(), note("tool_started", T0 + 3_000, { tool: "Bash" })];
    expect(shown(events, T0 + 4_000)?.tool).toBeUndefined();
    // The card's own row holds no tool either: the question is the whole story.
    expect(shown(withCard(), T0 + 2_500)?.tool).toBeUndefined();
  });

  it("shows a permission prompt as its own need, then goes back to the open question once it is allowed", () => {
    const asked = [...withCard(), note("approval_requested", T0 + 3_000, { tool: "Bash" })];
    expect(shown(asked, T0 + 4_000)?.state).toBe("blocked");
    expect(shown(asked, T0 + 4_000)?.tool).toBe("Bash");
    const allowed = [...asked, note("tool_started", T0 + 5_000, { tool: "Bash" })];
    const row = shown(allowed, T0 + 6_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
    expect(row?.tool).toBeUndefined();
  });

  it("keeps the question open when a second card is posted", () => {
    const events = [
      ...withCard(),
      note("tool_started", T0 + 3_000, { tool: "Bash" }),
      note("tool_started", T0 + 4_000, { tool: CARD }),
      note("tool_finished", T0 + 5_000, { tool: CARD }),
      note("tool_started", T0 + 6_000, { tool: "Bash" }),
    ];
    const row = shown(events, T0 + 7_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });

  it("behaves the same on the owner's own computer", () => {
    const local = (e: AgentEvent): AgentEvent => ({ ...e, runsIn: "terminal" });
    const events = [...withCard(), note("tool_started", T0 + 3_000, { tool: "Bash" })].map(local);
    const row = shown(events, T0 + 4_000);
    expect(row?.state).toBe("blocked");
    expect(row?.statusLine).toBe(ASKED_LINE);
  });
});
