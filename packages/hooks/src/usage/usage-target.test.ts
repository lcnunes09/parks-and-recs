import { describe, expect, it } from "vitest";
import { usageTarget } from "./usage-target.ts";

const base = { session_id: "abc123", cwd: "/home/owner/code/x" };

describe("usageTarget: which log a hook's counts come from", () => {
  it("reads the session's own log at the end of a turn and of a session", () => {
    for (const hook of ["Stop", "SessionEnd"]) {
      expect(usageTarget(hook, { ...base, transcript_path: "/l/abc123.jsonl" })).toEqual({
        path: "/l/abc123.jsonl",
        sessionId: "abc123",
        part: "main",
        main: true,
      });
    }
  });

  it("reads the helper's own log when a helper finishes (A helper's tokens are its own)", () => {
    const payload = {
      ...base,
      transcript_path: "/l/abc123.jsonl",
      agent_id: "ag_01EXAMPLE",
      agent_transcript_path: "/l/abc123/subagents/agent-ag_01EXAMPLE.jsonl",
    };
    expect(usageTarget("SubagentStop", payload)).toEqual({
      path: "/l/abc123/subagents/agent-ag_01EXAMPLE.jsonl",
      sessionId: "abc123",
      part: "ag_01EXAMPLE",
      main: false,
    });
  });

  it.each([
    ["any other hook", "PreToolUse", { ...base, transcript_path: "/l/x.jsonl" }],
    ["no log path", "Stop", base],
    ["no session", "Stop", { transcript_path: "/l/x.jsonl" }],
    ["a helper without its own log", "SubagentStop", { ...base, agent_id: "a" }],
    ["a helper without an id", "SubagentStop", { ...base, agent_transcript_path: "/l/a.jsonl" }],
    [
      "a helper id that is not an id",
      "SubagentStop",
      { ...base, agent_id: "../x y", agent_transcript_path: "/l/a.jsonl" },
    ],
    ["no payload", "Stop", null],
  ])("reads nothing for %s", (_name, hook, payload) => {
    expect(usageTarget(hook, payload)).toBeUndefined();
  });
});
