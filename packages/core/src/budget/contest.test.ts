import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { weekContest, TURN_CAP_MS } from "./contest.ts";

let n = 0;
const MIN = 60_000;
// The week of Monday 23 to Sunday 29 November 2026, on this computer's clock.
const week = { start: new Date(2026, 10, 23).getTime(), end: new Date(2026, 10, 30).getTime() };
const roster = ["builder", "reviewer", "tester", "writer", "releaser"];
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).getTime();

function note(type: EventType, agentId: string, when: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  n += 1;
  return {
    eventId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    agentId,
    sessionId: `s-${agentId}`,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(when).toISOString(),
    source: "claude_code_hook",
    ...extra,
  };
}

/** `count` turns, each starting `lengthMin` minutes before its reply; with a tool or without. */
function work(agentId: string, count: number, day: number, lengthMin: number, tool: boolean): AgentEvent[] {
  const events: AgentEvent[] = [];
  for (let i = 0; i < count; i += 1) {
    const start = at(day, 8) + i * 90 * MIN;
    events.push(note("prompt_received", agentId, start));
    if (tool) events.push(note("tool_started", agentId, start + MIN, { tool: "Edit" }));
    events.push(note("reply_ready", agentId, start + lengthMin * MIN));
  }
  return events;
}

describe("weekContest", () => {
  it("Real work beats many short replies", () => {
    const events = [
      ...work("builder", 20, 24, 27, true),
      ...work("reviewer", 48, 25, 2, false),
      ...work("reviewer", 12, 27, 5, true),
    ];
    const result = weekContest(events, week, roster);
    expect(result.winner).toBe("builder");
    expect(result.rows.find((r) => r.agentId === "builder")).toMatchObject({ workingTurns: 20, turns: 20 });
    expect(result.rows.find((r) => r.agentId === "reviewer")).toMatchObject({ workingTurns: 12, turns: 60 });
  });

  it("A forgotten session adds little: a turn counts at most 30 minutes", () => {
    const events = [note("prompt_received", "builder", at(24, 9)), note("reply_ready", "builder", at(25, 9))];
    const [row] = weekContest(events, week, roster).rows;
    expect(row?.workMs).toBe(TURN_CAP_MS);
    expect(TURN_CAP_MS).toBe(30 * MIN);
  });

  it("pairs each reply with its own session's request, so parallel threads do not mix", () => {
    const events = [
      note("prompt_received", "builder", at(24, 9), { sessionId: "one" }),
      note("prompt_received", "builder", at(24, 9, 10), { sessionId: "two" }),
      note("tool_started", "builder", at(24, 9, 11), { sessionId: "two", tool: "Bash" }),
      note("reply_ready", "builder", at(24, 9, 20), { sessionId: "two" }),
      note("reply_ready", "builder", at(24, 9, 25), { sessionId: "one" }),
    ];
    const [row] = weekContest(events, week, roster).rows;
    expect(row).toMatchObject({ turns: 2, workingTurns: 1, workMs: 10 * MIN + 25 * MIN });
  });

  it("counts only last week's replies and only teammates on the roster", () => {
    const events = [
      ...work("cloud:a1b2", 9, 24, 10, true),
      ...work("builder", 9, 30, 10, true),
      ...work("reviewer", 2, 25, 10, true),
    ];
    const result = weekContest(events, week, roster);
    expect(result.rows.map((r) => r.agentId)).toEqual(["reviewer"]);
  });

  it("an extra teammate with the most working time is not in the shares", () => {
    const events = [
      ...work("extra-nova", 30, 24, 25, true),
      ...work("builder", 12, 24, 20, true),
      ...work("reviewer", 10, 25, 20, true),
    ];
    const result = weekContest(events, week, roster);
    expect(result.rows.map((r) => r.agentId).sort()).toEqual(["builder", "reviewer"]);
    expect(result.winner).toBe("builder");
  });

  it("uses work tokens when known, and says when they are not", () => {
    const events = [...work("builder", 10, 24, 20, true), ...work("reviewer", 10, 25, 20, true)];
    const withTokens = weekContest(
      events,
      week,
      roster,
      new Map([
        ["reviewer", 9_000_000],
        ["builder", 1_000_000],
      ]),
    );
    expect(withTokens.tokensKnown).toBe(true);
    expect(withTokens.winner).toBe("reviewer");
    const without = weekContest(events, week, roster, new Map());
    expect(without.tokensKnown).toBe(false);
    expect(without.rows.every((r) => r.tokens === undefined)).toBe(true);
  });

  it("A tie goes to the teammate whose last reply came earlier", () => {
    const events = [...work("reviewer", 10, 24, 20, true), ...work("builder", 10, 26, 20, true)];
    expect(weekContest(events, week, roster).winner).toBe("reviewer");
  });

  it("Everything was on Sam: no star when one teammate did over three quarters", () => {
    const events = [...work("builder", 40, 24, 20, true), ...work("reviewer", 5, 25, 10, true)];
    const result = weekContest(events, week, roster);
    expect(result.winner).toBeUndefined();
    expect(result.reason).toBe("one-sided");
    expect(result.rows).toHaveLength(2);
  });

  it("Only one teammate worked: no star", () => {
    const events = [...work("builder", 30, 24, 20, true), ...work("reviewer", 3, 25, 20, true)];
    expect(weekContest(events, week, roster)).toMatchObject({ winner: undefined, reason: "too-few" });
  });

  it("an empty week has no star", () => {
    expect(weekContest([], week, roster)).toMatchObject({ winner: undefined, reason: "too-few", rows: [] });
  });

  it("A close week: 45 against 40 percent is a real contest", () => {
    const events = [
      ...work("builder", 9, 24, 20, true),
      ...work("reviewer", 8, 25, 20, true),
      ...work("tester", 3, 26, 20, true),
    ];
    const result = weekContest(events, week, roster);
    expect(result.reason).toBeUndefined();
    expect(result.winner).toBe("builder");
  });

  it("counts the days a teammate worked, on this computer's clock", () => {
    const events = [...work("builder", 1, 24, 10, true), ...work("builder", 1, 26, 10, true)];
    expect(weekContest(events, week, roster).rows[0]?.daysWorked).toBe(2);
  });

  it("gives the same result whatever order the notes arrive in", () => {
    const events = [...work("builder", 12, 24, 20, true), ...work("reviewer", 10, 25, 20, true)];
    const reversed = [...events].reverse();
    expect(weekContest(reversed, week, roster)).toEqual(weekContest(events, week, roster));
  });
});
