import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import {
  CLOUD_CREW_SEATS,
  CLOUD_QUIET_MS,
  deriveAgentStates,
  isCloudCrew,
  type Clock,
  type Roster,
} from "./index.ts";

const T0 = Date.parse("2026-12-05T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = { agents: () => [{ id: "builder", scheduled: false }] };

let counter = 0;
function note(agentId: string, type: EventType, at: number, extra: Partial<AgentEvent> = {}): AgentEvent {
  counter += 1;
  return {
    eventId: `evt-${String(counter)}`,
    agentId,
    sessionId: `session-${agentId}`,
    project: "parks-and-recs",
    type,
    occurredAt: new Date(at).toISOString(),
    source: "claude_code_hook",
    runsIn: "cloud",
    ...extra,
  };
}

const crew = (events: AgentEvent[], now: number) =>
  deriveAgentStates(events, clock(now), roster).filter((agent) => isCloudCrew(agent.agentId));

describe("the Cloud crew", () => {
  it("knows a Cloud crew id when it sees one", () => {
    expect(isCloudCrew("cloud:abc12345")).toBe(true);
    expect(isCloudCrew("builder")).toBe(false);
  });

  it("A thread on your phone: a cloud session shows after the roster, with its own state and facts", () => {
    const events = [
      note("cloud:abc12345", "prompt_received", T0, { sessionName: "Fix the sofa" }),
      note("cloud:abc12345", "tool_started", T0 + 1_000, { tool: "Edit" }),
    ];
    const all = deriveAgentStates(events, clock(T0 + 2_000), roster);

    expect(all.map((agent) => agent.agentId)).toEqual(["builder", "cloud:abc12345"]);
    expect(all[1]).toMatchObject({
      state: "calling_tool",
      tool: "Edit",
      sessionName: "Fix the sofa",
      runsIn: "cloud",
    });
  });

  it("Gone quiet: a cloud session that has sent nothing for 30 minutes leaves its desk", () => {
    const events = [note("cloud:abc12345", "reply_ready", T0)];

    expect(crew(events, T0 + CLOUD_QUIET_MS - 1)[0]?.state).toBe("replied");
    expect(crew(events, T0 + CLOUD_QUIET_MS)[0]).toMatchObject({
      state: "clocked_out",
      since: T0 + CLOUD_QUIET_MS,
    });
  });

  it("keeps at most six desks: the session quiet the longest leaves first", () => {
    const events = Array.from({ length: CLOUD_CREW_SEATS + 1 }, (_, i) =>
      note(`cloud:s${String(i)}`, "prompt_received", T0 + i * MINUTE),
    );
    const shown = crew(events, T0 + 10 * MINUTE);

    expect(shown.filter((agent) => agent.state !== "clocked_out")).toHaveLength(CLOUD_CREW_SEATS);
    expect(shown.find((agent) => agent.agentId === "cloud:s0")?.state).toBe("clocked_out");
  });

  it("forgets sessions after a day, so the list never grows without end", () => {
    const events = [
      note("cloud:old", "prompt_received", T0),
      note("cloud:new", "prompt_received", T0 + 25 * 60 * MINUTE),
    ];

    expect(crew(events, T0 + 25 * 60 * MINUTE).map((agent) => agent.agentId)).toEqual(["cloud:new"]);
  });

  it("lists the crew in the order they arrived, so desks do not shuffle", () => {
    const events = [
      note("cloud:first", "prompt_received", T0),
      note("cloud:second", "prompt_received", T0 + MINUTE),
      note("cloud:first", "tool_started", T0 + 2 * MINUTE, { tool: "Bash" }),
    ];

    expect(crew(events, T0 + 3 * MINUTE).map((agent) => agent.agentId)).toEqual([
      "cloud:first",
      "cloud:second",
    ]);
  });

  it("leaves a roster agent working in the cloud at its own place in the list", () => {
    const events = [note("builder", "tool_started", T0, { tool: "Edit" })];
    const all = deriveAgentStates(events, clock(T0), roster);

    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ agentId: "builder", runsIn: "cloud" });
  });
});

describe("where a cloud request came from", () => {
  it("keeps the environment's name and the start code a cloud session reported", () => {
    const events = [
      note("cloud:abc12345", "tool_started", T0, { cloudEnv: "Default", startedFrom: "remote_projects" }),
    ];
    const [member] = crew(events, T0);
    expect([member?.cloudEnv, member?.startedFrom]).toEqual(["Default", "remote_projects"]);
  });

  it("keeps them from the session's first note when later notes leave them out", () => {
    const events = [
      note("cloud:abc12345", "session_started", T0, { cloudEnv: "Locked", startedFrom: "remote_projects" }),
      note("cloud:abc12345", "tool_started", T0 + MINUTE),
    ];
    const [member] = crew(events, T0 + MINUTE);
    expect([member?.cloudEnv, member?.startedFrom]).toEqual(["Locked", "remote_projects"]);
  });

  it("ignores them on work that does not run in the cloud", () => {
    const events = [
      note("builder", "tool_started", T0, { runsIn: "terminal", cloudEnv: "Default", startedFrom: "cli" }),
    ];
    const [builder] = deriveAgentStates(events, clock(T0), roster);
    expect([builder?.cloudEnv, builder?.startedFrom]).toEqual([undefined, undefined]);
  });
});
