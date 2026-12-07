import { describe, expect, it } from "vitest";
import { parseAgentEvent, type AgentEvent } from "../events/index.ts";
import { validRawEvent } from "../events/fixtures.ts";
import type { Roster } from "../state/index.ts";
import { statusInputs, workAt } from "./status-inputs.ts";

const roster: Roster = {
  agents: () => [
    { id: "builder", scheduled: false },
    { id: "reviewer", scheduled: false },
  ],
};
const at = (time: string) => Date.parse(`2026-12-07T${time}-07:00`);
const MIDNIGHT = at("00:00:00");

function note(eventId: string, time: string, type: string, extra: Record<string, unknown> = {}): AgentEvent {
  const parsed = parseAgentEvent(
    validRawEvent({ eventId, type, occurredAt: `2026-12-07T${time}-07:00`, ...extra }),
  );
  if (!parsed.ok) throw new Error("bad test note");
  return parsed.event;
}

describe("statusInputs", () => {
  it("starts the day with everyone's state at midnight, even when nobody is working", () => {
    expect(statusInputs([], roster, MIDNIGHT, at("09:00:00"))).toEqual([
      {
        at: MIDNIGHT,
        id: `status:builder:${String(MIDNIGHT)}`,
        kind: "status",
        agentId: "builder",
        state: "idle",
      },
      {
        at: MIDNIGHT,
        id: `status:reviewer:${String(MIDNIGHT)}`,
        kind: "status",
        agentId: "reviewer",
        state: "idle",
      },
    ]);
  });

  it("notes a change at the moment the note says it happened", () => {
    const inputs = statusInputs([note("e1", "09:00:05", "tool_started")], roster, MIDNIGHT, at("10:00:00"));

    expect(inputs[2]).toEqual({
      at: at("09:00:05"),
      id: `status:builder:${String(at("09:00:05"))}`,
      kind: "status",
      agentId: "builder",
      state: "calling_tool",
    });
  });

  it("counts work from before midnight: someone still busy at midnight starts the day busy", () => {
    const yesterday = parseAgentEvent(
      validRawEvent({ eventId: "e0", type: "prompt_received", occurredAt: "2026-12-06T23:58:00-07:00" }),
    );
    if (!yesterday.ok) throw new Error("bad test note");

    expect(statusInputs([yesterday.event], roster, MIDNIGHT, at("00:01:00"))[0]).toMatchObject({
      agentId: "builder",
      state: "thinking",
    });
  });

  it("notices a quiet spell ending between notes, within the office's usual 15 seconds", () => {
    // Thinking falls back to idle after 5 quiet minutes.
    const inputs = statusInputs(
      [note("e1", "09:00:00", "prompt_received")],
      roster,
      MIDNIGHT,
      at("10:00:00"),
    );
    const idleAgain = inputs.find((input) => input.at > at("09:00:00"));

    expect(idleAgain).toMatchObject({ agentId: "builder", state: "idle" });
    expect(idleAgain?.at).toBeGreaterThanOrEqual(at("09:05:00"));
    expect(idleAgain?.at).toBeLessThanOrEqual(at("09:05:15"));
  });

  it("takes notes in the order they happened, even if one arrived late", () => {
    const late = note("e2", "09:00:10", "tool_finished");
    const early = note("e1", "09:00:05", "tool_started");
    const states = statusInputs([late, early], roster, MIDNIGHT, at("09:01:00"))
      .slice(2)
      .map((input) => input.kind === "status" && input.state);

    expect(states).toEqual(["calling_tool", "thinking"]);
  });

  it("leaves out notes from after `to`", () => {
    expect(
      statusInputs([note("e1", "11:00:00", "tool_started")], roster, MIDNIGHT, at("10:00:00")),
    ).toHaveLength(2);
  });

  it("counts a note heard twice once, by its id", () => {
    const started = note("e1", "09:00:05", "tool_started");
    const again = { ...started, occurredAt: new Date(at("09:00:40")).toISOString() };

    expect(statusInputs([started, again], roster, MIDNIGHT, at("09:05:00"))).toEqual(
      statusInputs([started], roster, MIDNIGHT, at("09:05:00")),
    );
  });

  it("given the work as it stood at the start (worked out once a day), gives the same day as the whole record", () => {
    const record = [
      note("y1", "23:59:00", "tool_started", { occurredAt: "2026-12-06T23:59:00-07:00" }),
      note("e1", "09:00:05", "tool_finished"),
      note("e2", "09:00:30", "prompt_received", { agentId: "reviewer" }),
    ];
    const start = workAt(record, MIDNIGHT);

    expect(start.sessions.size).toBe(1);
    expect(statusInputs(record, roster, MIDNIGHT, at("10:00:00"), start)).toEqual(
      statusInputs(record, roster, MIDNIGHT, at("10:00:00")),
    );
  });
});
