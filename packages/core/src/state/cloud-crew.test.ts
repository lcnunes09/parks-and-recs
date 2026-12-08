import { describe, expect, it } from "vitest";
import type { AgentEvent, EventType } from "../events/index.ts";
import { CLOUD_QUIET_MS, deriveAgentStates, isCloudCrew, type Clock, type Roster } from "./index.ts";

const T0 = Date.parse("2026-12-05T10:00:00-07:00");
const MINUTE = 60_000;
const clock = (ms: number): Clock => ({ now: () => new Date(ms) });
const roster: Roster = {
  agents: () => [
    { id: "generalist", scheduled: false, kind: "main-session" },
    { id: "reviewer", scheduled: false, kind: "claude-code-subagent" },
  ],
};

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

const shown = (events: AgentEvent[], now: number) => deriveAgentStates(events, clock(now), roster);
const sam = (events: AgentEvent[], now: number) => shown(events, now).find((a) => a.agentId === "generalist");

describe("cloud work at the team's desks", () => {
  it("A thread on your phone: Sam works it at his desk, and nobody new appears", () => {
    const events = [
      note("generalist", "prompt_received", T0, { sessionName: "Fix the sofa" }),
      note("generalist", "tool_started", T0 + 1_000, { tool: "Edit" }),
    ];

    expect(shown(events, T0 + 2_000).map((a) => a.agentId)).toEqual(["generalist", "reviewer"]);
    expect(sam(events, T0 + 2_000)).toMatchObject({ state: "calling_tool", tool: "Edit", runsIn: "cloud" });
  });

  it("A helper in the cloud: the Reviewer works at her own desk", () => {
    const events = [note("reviewer", "tool_started", T0, { tool: "Read" })];
    expect(shown(events, T0).find((a) => a.agentId === "reviewer")).toMatchObject({ state: "calling_tool" });
  });

  it("counts a note from an older reporter (cloud:<id>) as Sam's", () => {
    expect(isCloudCrew("cloud:abc12345")).toBe(true);
    const events = [note("cloud:abc12345", "prompt_received", T0)];

    expect(shown(events, T0).map((a) => a.agentId)).toEqual(["generalist", "reviewer"]);
    expect(sam(events, T0)?.state).toBe("thinking");
  });

  it("Gone quiet: a cloud session silent for 30 minutes no longer keeps Sam busy", () => {
    const events = [note("generalist", "approval_requested", T0, { tool: "Bash" })];

    expect(sam(events, T0 + CLOUD_QUIET_MS - 1)?.state).toBe("blocked");
    expect(sam(events, T0 + CLOUD_QUIET_MS)?.state).toBe("idle");
  });

  it("Two cloud threads: each gets its own teammate (one-teammate-per-thread)", () => {
    const events = [
      note("generalist", "prompt_received", T0, { sessionId: "a", cloudEnv: "Default" }),
      note("generalist", "approval_requested", T0 + 1, { sessionId: "b", tool: "Bash", cloudEnv: "Default" }),
    ];
    const everyone = shown(events, T0 + 1);

    expect(everyone.find((a) => a.agentId === "generalist")).toMatchObject({
      state: "thinking",
      runsIn: "cloud",
    });
    expect(everyone.find((a) => a.agentId === "extra:nova")).toMatchObject({
      state: "blocked",
      runsIn: "cloud",
    });
  });

  it("Cloud and laptop: each thread shows on its own teammate, with where it runs", () => {
    const events = [
      note("generalist", "prompt_received", T0, { sessionId: "a" }),
      note("generalist", "tool_started", T0 + 1, {
        sessionId: "b",
        tool: "Bash",
        runsIn: "terminal",
        device: "Home-PC",
      }),
    ];
    const everyone = shown(events, T0 + 1);

    expect(everyone.find((a) => a.agentId === "generalist")).toMatchObject({ runsIn: "cloud" });
    expect(everyone.find((a) => a.agentId === "extra:nova")).toMatchObject({
      state: "calling_tool",
      device: "Home-PC",
    });
  });
});

describe("where a cloud request came from", () => {
  it("keeps the environment's name and the start code a cloud session reported", () => {
    const events = [
      note("generalist", "tool_started", T0, { cloudEnv: "Default", startedFrom: "remote_projects" }),
    ];
    const member = sam(events, T0);
    expect([member?.cloudEnv, member?.startedFrom]).toEqual(["Default", "remote_projects"]);
  });

  it("keeps them from the session's first note when later notes leave them out", () => {
    const events = [
      note("generalist", "session_started", T0, { cloudEnv: "Locked", startedFrom: "remote_projects" }),
      note("generalist", "tool_started", T0 + MINUTE),
    ];
    const member = sam(events, T0 + MINUTE);
    expect([member?.cloudEnv, member?.startedFrom]).toEqual(["Locked", "remote_projects"]);
  });

  it("keeps the cloud thread's id, from any note of the session, for the card and For you", () => {
    const events = [
      note("generalist", "session_started", T0, { threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" }),
      note("generalist", "tool_started", T0 + MINUTE),
    ];
    expect(sam(events, T0 + MINUTE)?.threadId).toBe("cse_01ABCDEFGHJKMNPQRSTVWXYZ12");
  });

  it("ignores a thread id on work that does not run in the cloud", () => {
    const events = [
      note("reviewer", "tool_started", T0, {
        runsIn: "terminal",
        threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12",
      }),
    ];
    expect(shown(events, T0).find((a) => a.agentId === "reviewer")?.threadId).toBeUndefined();
  });

  it("ignores them on work that does not run in the cloud", () => {
    const events = [
      note("reviewer", "tool_started", T0, { runsIn: "terminal", cloudEnv: "Default", startedFrom: "cli" }),
    ];
    const reviewer = shown(events, T0).find((a) => a.agentId === "reviewer");
    expect([reviewer?.cloudEnv, reviewer?.startedFrom]).toEqual([undefined, undefined]);
  });
});
