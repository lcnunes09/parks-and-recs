import { describe, expect, it } from "vitest";
import payloads from "./__fixtures__/codex-payloads.json" with { type: "json" };
import { CODEX, CODEX_AGENT, CODEX_HOOK_TO_EVENT } from "./codex-mapping.ts";
import { toEvent, type ReporterContext } from "./to-event.ts";

// Codex helpers are not on the roster, so the reporter gives Codex no roster ids (see reporter.ts).
const context: ReporterContext = {
  defaultAgent: CODEX_AGENT,
  rosterIds: new Set(),
  now: new Date("2026-12-06T15:00:00Z"),
  newId: () => "evt-fixed",
  projectFor: () => "parks-and-recs",
};

const samples = new Map(Object.entries(payloads as unknown as Record<string, Record<string, unknown>>));
const cases = Object.entries(CODEX_HOOK_TO_EVENT).map(
  ([hook, type]) => [hook, type, samples.get(hook)] as const,
);

describe("Codex moments are reported as the Codex teammate", () => {
  it("maps every Codex moment the proposal lists, and nothing else", () => {
    expect(CODEX_HOOK_TO_EVENT).toEqual({
      SessionStart: "session_started",
      UserPromptSubmit: "prompt_received",
      PreToolUse: "tool_started",
      PostToolUse: "tool_finished",
      PermissionRequest: "approval_requested",
      SubagentStart: "subagent_started",
      SubagentStop: "subagent_finished",
      Stop: "reply_ready",
      SessionEnd: "session_finished",
    });
  });

  it.each(cases)(
    "turns Codex's %s into a %s note from Codex, on the Codex teammate",
    (hook, type, payload) => {
      expect(toEvent(hook, payload, context, CODEX)).toMatchObject({
        type,
        source: "codex_hook",
        agentId: CODEX_AGENT,
      });
    },
  );

  it("A Codex session shows on its teammate: the project and the model Codex reported", () => {
    expect(toEvent("SessionStart", samples.get("SessionStart"), context, CODEX)).toMatchObject({
      project: "parks-and-recs",
      model: "gpt-5.3-codex",
    });
  });

  it("Codex asks for approval: the note says it is asking, with the tool name only", () => {
    const note = toEvent("PermissionRequest", samples.get("PermissionRequest"), context, CODEX);
    expect(note).toMatchObject({ type: "approval_requested", tool: "Bash" });
  });

  it("A Codex helper shows on the Codex teammate and names no helper", () => {
    const note = toEvent("SubagentStart", samples.get("SubagentStart"), context, CODEX);
    expect(note?.agentId).toBe(CODEX_AGENT);
    expect(note).not.toHaveProperty("helper");
  });

  it.each(cases)(
    "never lets prompts, commands, replies or paths out of Codex's %s",
    (hook, _type, payload) => {
      const sent = JSON.stringify(toEvent(hook, payload, { ...context, shareTopic: true }, CODEX));
      expect(sent).not.toContain("CANARY");
      expect(sent).not.toContain("/home/owner");
    },
  );

  it("ignores Codex moments the office does not show, such as PreCompact", () => {
    expect(toEvent("PreCompact", { session_id: "cdx-1", cwd: "/x" }, context, CODEX)).toBeNull();
  });

  it("does not take a Claude Code hook name that Codex never sends, such as Notification", () => {
    expect(toEvent("Notification", { session_id: "cdx-1", cwd: "/x" }, context, CODEX)).toBeNull();
  });
});
