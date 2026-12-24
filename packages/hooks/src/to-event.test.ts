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

  it("Turn ends, session goes on: Stop says the agent replied, SessionEnd that the session finished", () => {
    expect(toEvent("Stop", samples.Stop, context)?.type).toBe("reply_ready");
    expect(toEvent("SessionEnd", samples.SessionEnd, context)?.type).toBe("session_finished");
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
      Stop: "reply_ready",
      SessionEnd: "session_finished",
    });
  });

  it.each(cases)("never lets prompts, commands, replies or paths out of %s", (hook, _type, payload) => {
    const sent = JSON.stringify(toEvent(hook, payload, context));
    expect(sent).not.toContain("CANARY");
    expect(sent).not.toContain("/home/owner");
  });

  it("Model and place are kept: the model and session name from SessionStart, and where it runs", () => {
    const payload = { ...samples.SessionStart, model: "claude-opus-5", session_title: "Fix login" };
    const note = toEvent("SessionStart", payload, { ...context, runsIn: "terminal" });

    expect([note?.model, note?.sessionName, note?.runsIn]).toEqual([
      "claude-opus-5",
      "Fix login",
      "terminal",
    ]);
  });

  it("Off by default: no part of the prompt leaves Claude Code", () => {
    const sent = JSON.stringify(toEvent("UserPromptSubmit", samples.UserPromptSubmit, context));
    expect(sent).not.toContain("password");
    expect(sent).not.toContain("topic");
  });

  it("Switched on: the topic is the first 60 characters of the prompt, on one line", () => {
    const prompt = "Fix the login page on Safari please,\n  the button does nothing when tapped on an iPhone";
    const payload = { ...samples.UserPromptSubmit, prompt };
    const note = toEvent("UserPromptSubmit", payload, { ...context, shareTopic: true });

    expect(note?.topic).toBe("Fix the login page on Safari please, the button does nothing");
    expect(note?.topic?.length).toBeLessThanOrEqual(60);
  });

  it("Switched on: a prompt that starts with a key gives no topic, and the note still goes", () => {
    const payload = {
      ...samples.UserPromptSubmit,
      prompt: "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123 is my key",
    };
    const note = toEvent("UserPromptSubmit", payload, { ...context, shareTopic: true });

    expect(note?.type).toBe("prompt_received");
    expect(note?.topic).toBeUndefined();
  });

  it("sends a topic only with a prompt, never on other notes", () => {
    const payload = { ...samples.PreToolUse, prompt: "hello" };
    expect(toEvent("PreToolUse", payload, { ...context, shareTopic: true })?.topic).toBeUndefined();
  });

  describe("the followed library agent (shared-agent-library)", () => {
    const prompt =
      "Role: Builder\nFeature: export\nProject: Next game\nAgent: iOS builder@3\n\nPlease read my secret plan, password hunter2.";
    const send = (hook = "UserPromptSubmit", extra: Partial<ReporterContext> = {}) =>
      toEvent(hook, { ...samples.UserPromptSubmit, prompt }, { ...context, ...extra });

    it("sends the agent name and version next to the role", () => {
      expect(send()).toMatchObject({ role: "builder", agentName: "iOS builder", agentVersion: 3 });
    });

    it("sends nothing else of the message", () => {
      const sent = JSON.stringify(send());
      for (const word of ["hunter2", "secret", "Please", "password"]) expect(sent).not.toContain(word);
    });

    it("reads it from the log's first message on a later note, and not for a roster helper", () => {
      expect(toEvent("PreToolUse", samples.PreToolUse, { ...context, firstMessage: prompt })?.agentName).toBe(
        "iOS builder",
      );
      const helper = toEvent(
        "SubagentStart",
        { ...samples.SubagentStart, agent_type: "reviewer" },
        { ...context, firstMessage: prompt },
      );
      expect(helper?.agentName).toBeUndefined();
    });
  });

  describe("the stated project name (report-project-name-for-every-thread)", () => {
    const prompt =
      "Role: Builder\nFeature: export\nProject: Next game\n\nPlease read my secret plan, password hunter2.";
    const send = (extra: Partial<ReporterContext> = {}, hook = "UserPromptSubmit") =>
      toEvent(hook, { ...samples.UserPromptSubmit, prompt }, { ...context, ...extra });

    it("sends the stated name next to the role and the feature", () => {
      expect(send()).toMatchObject({ role: "builder", feature: "export", projectName: "Next game" });
    });

    it("sends nothing else of the message", () => {
      const sent = JSON.stringify(send());
      for (const word of ["hunter2", "secret", "Please", "password"]) expect(sent).not.toContain(word);
    });

    it("reads the name from the log's first message on a later note", () => {
      const note = toEvent("PreToolUse", samples.PreToolUse, { ...context, firstMessage: prompt });
      expect(note?.projectName).toBe("Next game");
    });

    it("sends no name for a roster helper's own note", () => {
      const note = toEvent(
        "SubagentStart",
        { ...samples.SubagentStart, agent_type: "reviewer" },
        { ...context, firstMessage: prompt },
      );
      expect(note?.projectName).toBeUndefined();
    });
  });

  describe("the two labelled first lines (seat-threads-by-role)", () => {
    const prompt =
      "Role: Reviewer\nFeature: seat-threads\n\nPlease read my secret plan, password hunter2, and check it.";
    const send = (extra: Partial<ReporterContext> = {}, hook = "UserPromptSubmit") =>
      toEvent(hook, { ...samples.UserPromptSubmit, prompt }, { ...context, ...extra });

    it("sends the matched role and feature, with the topic setting off", () => {
      const note = send();
      expect(note).toMatchObject({ role: "reviewer", feature: "seat-threads" });
      expect(note?.topic).toBeUndefined();
    });

    it("never sends any other part of the message", () => {
      const sent = JSON.stringify(send());
      for (const word of ["hunter2", "secret", "Please", "password"]) expect(sent).not.toContain(word);
    });

    it("keeps the branch's feature when the branch has one, and still sends the role", () => {
      const note = send({ feature: "from-the-branch", kind: "feat" });
      expect(note).toMatchObject({ role: "reviewer", feature: "from-the-branch" });
    });

    it("reads the lines only from a prompt, never from other notes", () => {
      const note = toEvent("PreToolUse", { ...samples.PreToolUse, prompt }, context);
      expect(note?.role).toBeUndefined();
    });

    it("sends nothing for a message that does not start with the lines", () => {
      const note = toEvent(
        "UserPromptSubmit",
        { ...samples.UserPromptSubmit, prompt: "Please fix it.\nRole: Builder" },
        context,
      );
      expect(note?.role).toBeUndefined();
    });

    it("finds the lines in a wrapped project-thread message and sends nothing else of it", () => {
      const wrapped = `<session-context>\nsecret background hunter2\nThread title: "Builder: Fix"\n</session-context>\n<note>\n      Role: Reviewer\n      Feature: thread-role-detection\n</note>`;
      const note = toEvent("UserPromptSubmit", { ...samples.UserPromptSubmit, prompt: wrapped }, context);
      expect(note).toMatchObject({ role: "reviewer", feature: "thread-role-detection" });
      expect(JSON.stringify(note)).not.toContain("hunter2");
    });
  });

  describe("the first message read from the session log (find-thread-role-reliably)", () => {
    const firstMessage = `<session-context>\nsecret background hunter2\nThread title: "Builder: Fix"\n</session-context>\n<note>\n      Role: Builder\n      Feature: thread-role-detection\n</note>`;

    it("a later note carries the role and feature the first message named", () => {
      const note = toEvent("PreToolUse", samples.PreToolUse, { ...context, firstMessage });
      expect(note).toMatchObject({ role: "builder", feature: "thread-role-detection" });
    });

    it("names the thread by the title line of the wrapped message, when Claude sent no title", () => {
      const note = toEvent("PreToolUse", samples.PreToolUse, { ...context, firstMessage });
      expect(note?.sessionName).toBe("Builder: Fix");
    });

    it("keeps the title Claude itself sent", () => {
      const note = toEvent(
        "PreToolUse",
        { ...samples.PreToolUse, session_title: "Own title" },
        { ...context, firstMessage },
      );
      expect(note?.sessionName).toBe("Own title");
    });

    it("sends only the matched values, never the rest of the message", () => {
      const sent = JSON.stringify(toEvent("PreToolUse", samples.PreToolUse, { ...context, firstMessage }));
      for (const word of ["hunter2", "secret", "background"]) expect(sent).not.toContain(word);
    });

    it("the prompt itself wins when it names a role", () => {
      const prompt = "Role: Reviewer\nFeature: seat-threads";
      const note = toEvent(
        "UserPromptSubmit",
        { ...samples.UserPromptSubmit, prompt },
        { ...context, firstMessage },
      );
      expect(note).toMatchObject({ role: "reviewer", feature: "seat-threads" });
    });

    it("a message with no role leaves the note without one", () => {
      const note = toEvent("PreToolUse", samples.PreToolUse, { ...context, firstMessage: "Please fix it." });
      expect(note?.role).toBeUndefined();
    });

    it("a roster helper's own note never takes the thread's role", () => {
      const note = toEvent(
        "SubagentStart",
        { ...samples.SubagentStart, agent_type: "reviewer" },
        { ...context, firstMessage },
      );
      expect(note?.role).toBeUndefined();
    });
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
      permissionMode: "default",
    });
  });

  it("reports a roster helper's own work as that character", () => {
    const payload = { ...samples.PreToolUse, agent_type: "reviewer", agent_id: "ag_01EXAMPLE" };
    expect(toEvent("PreToolUse", payload, context)?.agentId).toBe("reviewer");
  });

  describe("a thread that runs as a team role (own-work-for-role-agent-threads)", () => {
    // Claude Code gives a note `agent_type` for a thread started with a role, and also `agent_id` only when the
    // note comes from a helper handed a job (hooks documentation, common input fields).
    const prompt = "Role: Builder\nFeature: export\nProject: Next game\n\nPlease read my secret plan.";
    const asRole = (extra: Record<string, unknown> = {}) => ({
      ...samples.PreToolUse,
      agent_type: "reviewer",
      ...extra,
    });

    it("is its own work: default character, lines read from the first message", () => {
      const note = toEvent("PreToolUse", asRole(), { ...context, firstMessage: prompt });
      expect(note).toMatchObject({
        agentId: "generalist",
        role: "builder",
        feature: "export",
        projectName: "Next game",
      });
    });

    it("reads the title from the thread's log and the session title", () => {
      const note = toEvent("SessionStart", asRole({ session_title: "Reviewer: check PR" }), context);
      expect(note).toMatchObject({ agentId: "generalist", sessionName: "Reviewer: check PR" });
    });

    it("uses its role label as the role when the first message names none", () => {
      expect(toEvent("PreToolUse", asRole(), context)?.role).toBe("reviewer");
    });

    it("lets a stated role line win over the label", () => {
      expect(toEvent("PreToolUse", asRole(), { ...context, firstMessage: prompt })?.role).toBe("builder");
    });

    it("keeps a real helper (with an agent id) on its teammate, with no lines", () => {
      const note = toEvent("PreToolUse", asRole({ agent_id: "ag_01EXAMPLE" }), {
        ...context,
        firstMessage: prompt,
      });
      expect(note?.agentId).toBe("reviewer");
      expect([note?.role, note?.feature, note?.projectName, note?.sessionName]).toEqual([
        undefined,
        undefined,
        undefined,
        undefined,
      ]);
    });

    it("keeps a hand-off note on the one who handed off, naming the helper", () => {
      const note = toEvent("SubagentStart", samples.SubagentStart, { ...context, firstMessage: prompt });
      expect(note).toMatchObject({ agentId: "generalist", helper: "reviewer" });
      expect(note?.role).toBeUndefined();
    });

    it("sends no role for a label that is not on the roster", () => {
      expect(
        toEvent("PreToolUse", { ...samples.PreToolUse, agent_type: "Explore" }, context)?.role,
      ).toBeUndefined();
    });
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

  it("sends the session's permission mode (Permission mode is kept)", () => {
    const payload = { ...samples.PreToolUse, permission_mode: "acceptEdits" };
    expect(toEvent("PreToolUse", payload, context)?.permissionMode).toBe("acceptEdits");
  });

  it("leaves out a permission mode that is not on the list", () => {
    const payload = { ...samples.PreToolUse, permission_mode: "manual" };
    const event = toEvent("PreToolUse", payload, context);
    expect(event?.type).toBe("tool_started");
    expect(event).not.toHaveProperty("permissionMode");
  });

  it("names the roster helper on a hand-off (Helper named on a hand-off)", () => {
    expect(toEvent("SubagentStart", samples.SubagentStart, context)?.helper).toBe("reviewer");
    expect(toEvent("SubagentStop", samples.SubagentStop, context)?.helper).toBe("reviewer");
  });

  it("leaves out a helper that is not on the roster", () => {
    const payload = { ...samples.SubagentStart, agent_type: "Explore" };
    expect(toEvent("SubagentStart", payload, context)).not.toHaveProperty("helper");
  });

  it("names no helper on a note that is not a hand-off", () => {
    const payload = { ...samples.PreToolUse, agent_type: "reviewer" };
    expect(toEvent("PreToolUse", payload, context)).not.toHaveProperty("helper");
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
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{2}:\d{2}$/,
    );
  });

  it("keeps the thousandth of a second, so notes sent close together keep their order", () => {
    const first = new Date("2026-12-04T15:00:00.100Z");
    const second = new Date("2026-12-04T15:00:00.300Z");
    expect(Date.parse(localIsoWithOffset(second)) - Date.parse(localIsoWithOffset(first))).toBe(200);
  });
});
