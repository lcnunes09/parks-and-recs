import { describe, expect, it } from "vitest";
import payloads from "./__fixtures__/hook-payloads.json" with { type: "json" };
import { HOOK_TO_EVENT, type HookName } from "./hook-mapping.ts";
import { localIsoWithOffset, toEvent, toId, type ReporterContext } from "./to-event.ts";

const context: ReporterContext = {
  defaultAgent: "generalist",
  rosterIds: new Set(["generalist", "builder", "reviewer"]),
  now: new Date("2026-12-04T15:00:00Z"),
  newId: () => "evt-fixed",
  projectFor: () => "parks-and-recs",
};

const samples = payloads as unknown as Record<HookName, Record<string, unknown>>;
/** [hook, the note type it should become, its sample payload] for each mapped hook. */
const cases = (Object.entries(HOOK_TO_EVENT) as [HookName, string][]).map(
  ([hook, type]) => [hook, type, new Map(Object.entries(samples)).get(hook)] as const,
);

describe("toEvent", () => {
  it.each(cases)("turns %s into a %s note", (hook, type, payload) => {
    expect(toEvent(hook, payload, context)?.type).toBe(type);
  });

  it("maps every hook the proposal lists", () => {
    expect(HOOK_TO_EVENT).toEqual({
      SessionStart: "session_started",
      UserPromptSubmit: "prompt_received",
      PreToolUse: "tool_started",
      PostToolUse: "tool_finished",
      Notification: "needs_attention",
      PermissionRequest: "approval_requested",
      SubagentStart: "subagent_started",
      SubagentStop: "subagent_finished",
      Stop: "session_finished",
      SessionEnd: "session_finished",
    });
  });

  it.each(cases)("never lets prompts, commands, replies or paths out of %s", (hook, _type, payload) => {
    const sent = JSON.stringify(toEvent(hook, payload, context));
    expect(sent).not.toContain("CANARY");
    expect(sent).not.toContain("/home/owner");
  });

  it("names the tool and nothing about what it runs", () => {
    expect(toEvent("PreToolUse", samples.PreToolUse, context)).toEqual({
      eventId: "evt-fixed",
      agentId: "generalist",
      sessionId: "abc123",
      project: "parks-and-recs",
      type: "tool_started",
      occurredAt: localIsoWithOffset(context.now),
      source: "claude_code_hook",
      tool: "Bash",
    });
  });

  it("reports a roster helper's own work as that character", () => {
    const payload = { ...samples.PreToolUse, agent_type: "reviewer" };
    expect(toEvent("PreToolUse", payload, context)?.agentId).toBe("reviewer");
  });

  it("reports helpers that are not on the roster as the default character", () => {
    const payload = { ...samples.PreToolUse, agent_type: "Explore" };
    expect(toEvent("PreToolUse", payload, context)?.agentId).toBe("generalist");
  });

  it("shows the hand-off on the character who handed off, not on the helper", () => {
    expect(toEvent("SubagentStart", samples.SubagentStart, context)?.agentId).toBe("generalist");
    expect(toEvent("SubagentStop", samples.SubagentStop, context)?.agentId).toBe("generalist");
  });

  it("uses only the project folder's name", () => {
    const seen: string[] = [];
    toEvent("SessionStart", samples.SessionStart, {
      ...context,
      projectFor: (cwd) => {
        seen.push(cwd);
        return "parks-and-recs";
      },
    });
    expect(seen).toEqual(["/home/owner/code/parks-and-recs/apps/server"]);
  });

  it.each([
    ["an unknown hook", "PreCompact", samples.PreToolUse],
    ["a payload that is not an object", "PreToolUse", "nope"],
    ["a payload without a session id", "PreToolUse", { cwd: "/x" }],
    ["a payload without a folder", "PreToolUse", { session_id: "abc" }],
  ])("sends nothing for %s", (_label, hook, payload) => {
    expect(toEvent(hook, payload, context)).toBeNull();
  });

  it("leaves out a tool name that is not a plain name", () => {
    const payload = { ...samples.PreToolUse, tool_name: "Bash; rm -rf /" };
    expect(toEvent("PreToolUse", payload, context)).not.toHaveProperty("tool");
  });
});

describe("toId", () => {
  it.each([
    ["My Project!", "My-Project-"],
    ["", undefined],
    ["x".repeat(200), "x".repeat(128)],
  ])("cleans %j", (raw, expected) => {
    expect(toId(raw)).toBe(expected);
  });
});

describe("localIsoWithOffset", () => {
  it("writes local time with its offset, which the activity rules accept", () => {
    expect(localIsoWithOffset(new Date("2026-12-04T15:00:00Z"))).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
    );
  });
});
