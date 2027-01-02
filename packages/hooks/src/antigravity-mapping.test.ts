import { describe, expect, it } from "vitest";
import { antigravityToEvent, normalizeModelName } from "./antigravity-mapping.ts";
import type { ReporterContext } from "./to-event.ts";

const NOW = new Date("2026-12-29T10:00:00-07:00");
const ROSTER = new Set(["generalist", "builder", "reviewer", "spec-writer", "qa-tester"]);

const ctx = (over: Partial<ReporterContext> = {}): ReporterContext => ({
  defaultAgent: "generalist",
  rosterIds: ROSTER,
  now: NOW,
  newId: () => "evt-1",
  projectFor: (cwd) => (cwd.includes("parks-and-recs") ? "parks-and-recs" : "other"),
  runsIn: "desktop",
  ...over,
});

describe("normalizeModelName", () => {
  it("normalizes Antigravity model labels into core-safe lowercase slugs", () => {
    expect(normalizeModelName("Gemini 4 Neon (High)")).toBe("gemini-4-neon-high");
    expect(normalizeModelName("gemini_pro_2.5")).toBe("gemini-pro-2.5");
    expect(normalizeModelName("   ")).toBeUndefined();
    expect(normalizeModelName(undefined)).toBeUndefined();
  });
});

describe("antigravityToEvent (add-antigravity-agent)", () => {
  it("maps SessionStart, PreInvocation (0), PreToolUse, PostToolUse, and Stop", () => {
    const base = {
      conversationId: "conv-123",
      cwd: "\\\\wsl.localhost\\Ubuntu\\home\\me\\dev\\parks-and-recs",
      modelName: "Gemini 4 Neon (High)",
    };
    expect(antigravityToEvent("SessionStart", base, ctx())).toMatchObject({
      agentId: "generalist",
      sessionId: "conv-123",
      project: "parks-and-recs",
      type: "session_started",
      source: "antigravity_hook",
      model: "gemini-4-neon-high",
      runsIn: "desktop",
    });
    expect(
      antigravityToEvent("PreInvocation", { ...base, invocationNum: 0, lastUserInput: "hi" }, ctx())?.type,
    ).toBe("prompt_received");
    expect(
      antigravityToEvent(
        "PreToolUse",
        { ...base, toolCall: { name: "edit_file", args: { Path: "/secret" } } },
        ctx(),
      ),
    ).toMatchObject({ type: "tool_started", tool: "edit_file" });
    expect(
      antigravityToEvent(
        "PostToolUse",
        { ...base, toolCall: { name: "edit_file", args: { Path: "/secret" } } },
        ctx(),
      ),
    ).toMatchObject({ type: "tool_finished", tool: "edit_file" });
    expect(antigravityToEvent("Stop", base, ctx())?.type).toBe("reply_ready");
  });

  it("ignores mid-turn PreInvocation calls (invocationNum > 0)", () => {
    expect(
      antigravityToEvent(
        "PreInvocation",
        { conversationId: "c1", cwd: "/repo/parks-and-recs", invocationNum: 1, lastUserInput: "hi" },
        ctx(),
      ),
    ).toBeNull();
  });

  it("extracts only closed-list Role and Feature lines and never leaks lastUserInput or secrets", () => {
    const secret = "sk-secret-password-never-send";
    const event = antigravityToEvent(
      "PreInvocation",
      {
        conversationId: "conv-role",
        workspacePaths: ["/home/me/parks-and-recs"],
        invocationNum: 0,
        lastUserInput: `Role: Builder\nFeature: antigravity-hooks\nPlease fix ${secret}`,
      },
      ctx(),
    );
    expect(event).toMatchObject({
      type: "prompt_received",
      role: "builder",
      feature: "antigravity-hooks",
      project: "parks-and-recs",
    });
    expect(JSON.stringify(event)).not.toContain(secret);
    expect(JSON.stringify(event)).not.toContain("Please fix");
  });

  it("emits a roster hand-off with short Role title for invoke_subagent without leaking Prompt or args", () => {
    const event = antigravityToEvent(
      "PreToolUse",
      {
        conversationId: "conv-parent",
        cwd: "/home/me/parks-and-recs",
        toolCall: {
          name: "invoke_subagent",
          args: { TypeName: "reviewer", Role: "Security Reviewer", Prompt: "TOP SECRET PROMPT" },
        },
      },
      ctx(),
    );
    expect(event).toMatchObject({
      type: "subagent_started",
      helper: "reviewer",
      sessionName: "Security Reviewer",
    });
    expect(JSON.stringify(event)).not.toContain("TOP SECRET");
  });

  it("does not emit subagent_finished on PostToolUse of invoke_subagent (async background launch)", () => {
    const event = antigravityToEvent(
      "PostToolUse",
      {
        conversationId: "conv-parent",
        cwd: "/home/me/parks-and-recs",
        toolCall: { name: "invoke_subagent", args: { TypeName: "spec-writer", Prompt: "secret" } },
      },
      ctx(),
    );
    expect(event).toBeNull();
  });

  it("falls back to tool_started when invoke_subagent targets a non-roster type", () => {
    const event = antigravityToEvent(
      "PreToolUse",
      {
        conversationId: "conv-parent",
        cwd: "/home/me/parks-and-recs",
        toolCall: { name: "invoke_subagent", args: { TypeName: "research", Prompt: "secret" } },
      },
      ctx(),
    );
    expect(event).toMatchObject({ type: "tool_started", tool: "invoke_subagent" });
    expect(event).not.toHaveProperty("helper");
  });

  it("forwards a sanitized short Role title for non-roster invoke_subagent without forging helper or leaking Prompt", () => {
    const longRole = `Image Generator ${"x".repeat(60)}`;
    const event = antigravityToEvent(
      "PreToolUse",
      {
        conversationId: "conv-parent",
        cwd: "/home/me/parks-and-recs",
        toolCall: {
          name: "invoke_subagent",
          args: { TypeName: "image-generator", Role: longRole, Prompt: "TOP SECRET PROMPT" },
        },
      },
      ctx(),
    );
    expect(event).toMatchObject({
      type: "tool_started",
      tool: "invoke_subagent",
      sessionName: longRole.slice(0, 48).trim(),
    });
    expect(event).not.toHaveProperty("helper");
    expect(JSON.stringify(event)).not.toContain("TOP SECRET");
  });

  it("never leaks toolCall.args, transcriptPath, or artifactDirectoryPath", () => {
    const event = antigravityToEvent(
      "PreToolUse",
      {
        conversationId: "conv-priv",
        cwd: "/home/me/parks-and-recs",
        transcriptPath: "/secret/transcript.jsonl",
        artifactDirectoryPath: "/secret/artifacts",
        toolCall: { name: "run_command", args: { CommandLine: "echo TOKEN=abc123" } },
      },
      ctx(),
    );
    const json = JSON.stringify(event);
    expect(json).not.toContain("TOKEN=abc123");
    expect(json).not.toContain("transcript");
    expect(json).not.toContain("artifacts");
  });

  it("returns null for unknown hooks or missing conversationId/cwd", () => {
    expect(antigravityToEvent("UnknownHook", { conversationId: "c", cwd: "/a" }, ctx())).toBeNull();
    expect(antigravityToEvent("Stop", { cwd: "/a" }, ctx())).toBeNull();
    expect(antigravityToEvent("Stop", { conversationId: "c" }, ctx())).toBeNull();
  });
});
