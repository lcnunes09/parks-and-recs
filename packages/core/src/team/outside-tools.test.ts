import { describe, expect, it } from "vitest";
import { harnessFor } from "./harness.ts";
import { outsideToolOf, outsideToolOfSource } from "./outside-tools.ts";
import { parseRoster } from "./roster.ts";

describe("Outside tools are marked (add-codex-agent)", () => {
  it("names OpenAI Codex for the Codex teammate's kind, and nothing for Claude Code kinds", () => {
    expect(outsideToolOf("codex-session")).toBe("OpenAI Codex");
    expect(outsideToolOf("main-session")).toBeUndefined();
    expect(outsideToolOf("claude-code-subagent")).toBeUndefined();
    expect(outsideToolOf("scheduled-task-group")).toBeUndefined();
  });

  it("puts the tool in the harness, so every screen can say 'Runs in OpenAI Codex'", () => {
    expect(harnessFor({ kind: "codex-session", signOff: [] }, undefined)).toMatchObject({
      runsOn: "computer",
      outsideTool: "OpenAI Codex",
    });
    expect(harnessFor({ kind: "claude-code-subagent", signOff: [] }, undefined)).not.toHaveProperty(
      "outsideTool",
    );
  });

  it("gives the Codex teammate no roster model: Codex reports its own, and the team default is Claude's", () => {
    const [remy, leo] = parseRoster(
      "defaults:\n  model: claude-sonnet-5-5\nagents:\n  - id: codex\n    kind: codex-session\n  - id: builder\n",
    );
    expect(remy).not.toHaveProperty("model");
    expect(leo?.model).toEqual({ id: "claude-sonnet-5-5", source: "team-default" });
  });

  it("maps event sources to outside tools so shared teammates show the active session's tool (add-antigravity-agent)", () => {
    expect(outsideToolOfSource("antigravity_hook")).toBe("Antigravity");
    expect(outsideToolOfSource("codex_hook")).toBe("OpenAI Codex");
    expect(outsideToolOfSource("claude_code_hook")).toBeUndefined();
    expect(outsideToolOfSource("scheduled_task")).toBeUndefined();
    expect(outsideToolOfSource(undefined)).toBeUndefined();
  });
});
