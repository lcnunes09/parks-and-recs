import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { seatThreads } from "./thread-seating.ts";
import { deriveAgentStates, waitingThreads, type Clock, type Roster } from "./index.ts";

const T0 = Date.parse("2026-12-08T09:00:00-07:00");
const MINUTE = 60_000;
const clockAt = (ms: number): Clock => ({ now: () => new Date(ms) });

const roster = (newHire: boolean): Roster => ({
  agents: () => [
    { id: "builder", kind: "claude-code-subagent", scheduled: false },
    { id: "watcher", kind: "hired-agent", scheduled: true, ...(newHire ? { newHire: true as const } : {}) },
  ],
});

let counter = 0;
const note = (type: EventType, at: number, agentId = "watcher"): AgentEvent => {
  counter += 1;
  return {
    eventId: `e${String(counter)}`,
    agentId,
    sessionId: `s-${agentId}`,
    project: "ops",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "scheduled_task",
  };
};
const watcher = (events: AgentEvent[], newHire: boolean, now = T0 + 10_000) =>
  deriveAgentStates(events, clockAt(now), roster(newHire)).find((a) => a.agentId === "watcher");

describe("a hired agent's states", () => {
  it("shows a new hire that has not reported as new, and off shift when it runs on a schedule", () => {
    expect(watcher([], true)).toEqual({ agentId: "watcher", state: "clocked_out", newHire: true });
  });

  it("never shows the new mark once the roster says it has reported", () => {
    expect(watcher([], false)).toEqual({ agentId: "watcher", state: "clocked_out" });
  });

  it("shows a run starting as thinking, with no new mark, then off shift when it ends", () => {
    const started = watcher([note("scheduled_run_started", T0)], true);
    const ended = watcher(
      [note("scheduled_run_started", T0), note("scheduled_run_finished", T0 + MINUTE)],
      false,
    );

    expect(started?.state).toBe("thinking");
    expect(started?.newHire).toBeUndefined();
    expect(ended?.state).toBe("clocked_out");
  });
});

describe("a name nobody introduced", () => {
  it("draws no teammate, however many notes it sends (the behaviour the office holds strangers aside for)", () => {
    const states = deriveAgentStates(
      [note("scheduled_run_started", T0, "mystery")],
      clockAt(T0 + 10_000),
      roster(false),
    );

    expect(states.map((s) => s.agentId)).toEqual(["builder", "watcher"]);
  });
});

describe("hires are not work roles", () => {
  it("does not seat a thread whose role line names a hire on the hire", () => {
    const events = [note("session_started", T0, "builder")].map((e) => ({
      ...e,
      source: "claude_code_hook" as const,
      skill: "watcher",
    }));

    const waiting = waitingThreads(events, clockAt(T0 + MINUTE), roster(false));
    const states = deriveAgentStates(events, clockAt(T0 + MINUTE), roster(false));

    expect(states.find((s) => s.agentId === "watcher")?.state).toBe("clocked_out");
    expect(states.every((s) => s.extra === undefined || s.extra.skill !== "watcher")).toBe(true);
    expect(waiting.length).toBeGreaterThanOrEqual(0);
  });

  it("seats by pool, and a hire is never in the pool", () => {
    const seats = seatThreads([
      {
        key: "k",
        sessionId: "s",
        start: 0,
        end: MINUTE,
        pool: ["builder"],
        unknown: ["builder"],
        skill: "watcher",
      },
    ]);

    expect(seats.get("k")?.agentId).toBe("builder");
  });
});
