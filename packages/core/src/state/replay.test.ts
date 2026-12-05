import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseAgentEvent, type AgentEvent } from "../events/index.ts";
import { deriveAgentStates, type Clock, type Roster } from "./index.ts";

/**
 * A recorded sample session (fake values only) that mixes a duplicate, a late event,
 * a dropped prompt field, two projects and a scheduled shift.
 */
const raw = JSON.parse(
  readFileSync(new URL("./__fixtures__/sample-session.json", import.meta.url), "utf8"),
) as unknown[];

const events: AgentEvent[] = raw.map((item) => {
  const result = parseAgentEvent(item);
  if (!result.ok) throw new Error(result.errors.map((e) => e.reason).join("; "));
  return result.event;
});

const roster: Roster = {
  agents: () => [
    { id: "builder", scheduled: false },
    { id: "reviewer", scheduled: false },
    { id: "inbox-manager", scheduled: true },
  ],
};
const clock: Clock = { now: () => new Date("2026-12-04T09:10:00-07:00") };
const at = (time: string): number => Date.parse(`2026-12-04T${time}-07:00`);

describe("replay", () => {
  it("produces identical states when the same events are replayed twice with the same clock", () => {
    expect(deriveAgentStates(events, clock, roster)).toEqual(deriveAgentStates(events, clock, roster));
  });

  it("matches the expected office at 09:10", () => {
    expect(deriveAgentStates(events, clock, roster)).toEqual([
      {
        agentId: "builder",
        state: "blocked",
        project: "parks-and-recs",
        since: at("09:04:00"),
        statusLine: "Wants to push a branch",
        sessionSince: at("09:00:00"),
        lastHeardAt: at("09:04:00"),
      },
      {
        agentId: "reviewer",
        state: "calling_tool",
        project: "mobile-app",
        tool: "Read",
        since: at("09:07:00"),
        sessionSince: at("09:03:00"),
        lastHeardAt: at("09:07:00"),
      },
      {
        agentId: "inbox-manager",
        state: "clocked_out",
        project: "inbox",
        since: at("09:06:30"),
        sessionSince: at("09:05:00"),
        lastHeardAt: at("09:06:30"),
      },
    ]);
  });

  it("never carries the dropped prompt text into the parsed events", () => {
    expect(JSON.stringify(events)).not.toContain("fake prompt");
  });
});
