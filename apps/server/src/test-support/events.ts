import type { AgentEvent, Clock, EventType, Roster } from "@parks-and-recs/core";

/** Shared test helpers, so every test builds events the same way (no copy-pasted fixtures). */
export const T0 = Date.parse("2026-12-04T10:00:00-07:00");
export const SECOND = 1_000;
export const MINUTE = 60 * SECOND;

/** A clock the test moves by hand. */
export function manualClock(startMs = T0): Clock & { advance(ms: number): void } {
  let nowMs = startMs;
  return {
    now: () => new Date(nowMs),
    advance: (ms) => {
      nowMs += ms;
    },
  };
}

/**
 * A clock five minutes after local midnight on the same day as `T0`. Starting the office replays the day's life one
 * second at a time from midnight, so a late-in-the-day clock makes every start replay hours of seconds (about half a
 * second here, several times that on a busy CI machine). Tests that start the office use this one instead.
 */
export function earlyMorningClock(): Clock & { advance(ms: number): void } {
  return manualClock(new Date(T0).setHours(0, 5, 0, 0));
}

export const testRoster: Roster = {
  agents: () => [
    { id: "builder", scheduled: false },
    { id: "reviewer", scheduled: false },
  ],
};

let counter = 0;
export function makeEvent(
  type: EventType,
  overrides: Partial<AgentEvent> & { at?: number } = {},
): AgentEvent {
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
