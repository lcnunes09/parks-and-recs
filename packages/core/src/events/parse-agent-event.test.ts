import { describe, expect, it } from "vitest";
import { parseAgentEvent } from "./parse-agent-event.ts";
import { isDeviceName } from "./agent-event-schema.ts";
import { PERMISSION_MODES } from "./event-types.ts";
import { validRawEvent } from "./fixtures.ts";

/** Helper: parse and expect a rejection, returning the joined reasons. */
function rejectionReasons(raw: unknown): string {
  const result = parseAgentEvent(raw);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("expected a rejection");
  return result.errors.map((e) => e.reason).join(" | ");
}

describe("parseAgentEvent: allowed fields", () => {
  it("accepts a valid event and keeps exactly the allowed fields", () => {
    const result = parseAgentEvent(validRawEvent());
    expect(result).toEqual({ ok: true, event: validRawEvent() });
  });

  it("accepts an event without the optional tool and label", () => {
    const { tool: _tool, label: _label, ...required } = validRawEvent({ type: "session_started" });
    const result = parseAgentEvent(required);
    expect(result.ok).toBe(true);
  });

  it("drops unknown fields such as prompt and file_contents", () => {
    const result = parseAgentEvent(
      validRawEvent({ prompt: "please fix my bug", file_contents: "const x = 1" }),
    );
    expect(result).toEqual({ ok: true, event: validRawEvent() });
  });

  it("never keeps any part of a prompt field", () => {
    const result = parseAgentEvent(validRawEvent({ prompt: "my private message" }));
    expect(JSON.stringify(result)).not.toContain("my private message");
  });

  it("rejects input that is not an object", () => {
    expect(parseAgentEvent("hello").ok).toBe(false);
    expect(parseAgentEvent(null).ok).toBe(false);
  });
});

describe("parseAgentEvent: types and sources", () => {
  it("rejects an unsupported event type and names the type field", () => {
    expect(rejectionReasons(validRawEvent({ type: "launch_rocket" }))).toMatch(/^type:/);
  });

  it("rejects an unknown source and names the source field", () => {
    expect(rejectionReasons(validRawEvent({ source: "email_body" }))).toMatch(/^source:/);
  });

  it("accepts a note from a Codex session on your computer (add-codex-agent)", () => {
    const result = parseAgentEvent(validRawEvent({ source: "codex_hook" }));
    expect(result).toEqual({ ok: true, event: validRawEvent({ source: "codex_hook" }) });
  });

  it("accepts a note from an Antigravity session on your computer (add-antigravity-agent)", () => {
    const result = parseAgentEvent(validRawEvent({ source: "antigravity_hook" }));
    expect(result).toEqual({ ok: true, event: validRawEvent({ source: "antigravity_hook" }) });
  });

  it("refuses Gemini CLI, which is not a sender yet, and names the source field", () => {
    expect(rejectionReasons(validRawEvent({ source: "gemini_hook" }))).toMatch(/^source:/);
  });

  it("rejects a missing required field", () => {
    const { agentId: _agentId, ...rest } = validRawEvent();
    expect(rejectionReasons(rest)).toMatch(/^agentId:/);
  });
});

describe("parseAgentEvent: field limits", () => {
  it("rejects a 500-character project name and names the field", () => {
    expect(rejectionReasons(validRawEvent({ project: "p".repeat(500) }))).toMatch(/^project:/);
  });

  it("accepts ids made of letters, digits, dot, dash, underscore and colon", () => {
    expect(parseAgentEvent(validRawEvent({ sessionId: "a.b-c_d:9" })).ok).toBe(true);
  });

  it("rejects a status label longer than 80 characters", () => {
    expect(rejectionReasons(validRawEvent({ label: "x".repeat(81) }))).toMatch(/^label:/);
  });

  it("rejects a status label with line breaks or control characters", () => {
    expect(rejectionReasons(validRawEvent({ label: "line one\nline two" }))).toMatch(/^label:/);
  });

  it("keeps markup in the label as literal text", () => {
    const result = parseAgentEvent(validRawEvent({ label: "<b>hi</b>" }));
    expect(result).toEqual({ ok: true, event: validRawEvent({ label: "<b>hi</b>" }) });
  });

  it("rejects an occurred-at value without a time zone", () => {
    expect(rejectionReasons(validRawEvent({ occurredAt: "2026-12-04 10:00" }))).toMatch(/^occurredAt:/);
    expect(rejectionReasons(validRawEvent({ occurredAt: "2026-12-04T10:00:00" }))).toMatch(/^occurredAt:/);
  });

  it("accepts UTC and offset time zones", () => {
    expect(parseAgentEvent(validRawEvent({ occurredAt: "2026-12-04T17:00:00Z" })).ok).toBe(true);
    expect(parseAgentEvent(validRawEvent({ occurredAt: "2026-12-04T10:00:00.123-07:00" })).ok).toBe(true);
  });
});

describe("parseAgentEvent: sensitive content and safe errors", () => {
  it.each([
    ["an sk- API key", "sk-ant-api03-AbCdEfGhIjKlMnOpQrStUv"],
    ["a GitHub token", "ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"],
    ["an AWS access key", "AKIAABCDEFGHIJKLMNOP"],
    ["a long random string", "token Zx8kQ2mP9vL4nR7tY1wB6cD3fG5hJ0sA2qE"],
  ])("rejects a label that looks like %s without repeating it", (_name, secret) => {
    const reasons = rejectionReasons(validRawEvent({ label: secret }));
    expect(reasons).toMatch(/^label:/);
    expect(reasons).not.toContain(secret);
  });

  it("does not flag ordinary status text", () => {
    expect(parseAgentEvent(validRawEvent({ label: "Running the unit tests for core" })).ok).toBe(true);
  });

  it("names the agent id field and the broken rule without echoing the value", () => {
    const reasons = rejectionReasons(validRawEvent({ agentId: "bad agent" }));
    expect(reasons).toMatch(/^agentId: /);
    expect(reasons).toMatch(/letters, digits/);
    expect(reasons).not.toContain("bad agent");
  });

  it("never echoes any rejected value, for every invalid field", () => {
    const marker = "LEAKCHECK";
    const raw = validRawEvent({
      eventId: `${marker} 1`,
      type: `${marker}_type`,
      source: `${marker}_src`,
      occurredAt: marker,
      label: `${marker}\n`,
    });
    expect(rejectionReasons(raw)).not.toContain(marker);
  });
});

describe("parseAgentEvent: harness facts", () => {
  it("keeps a permission mode from the list (Permission mode is kept)", () => {
    const result = parseAgentEvent(validRawEvent({ permissionMode: "acceptEdits" }));
    expect(result.ok && result.event.permissionMode).toBe("acceptEdits");
  });

  it("knows every mode Claude Code sends, including dontAsk", () => {
    expect(PERMISSION_MODES).toEqual([
      "default",
      "plan",
      "acceptEdits",
      "auto",
      "dontAsk",
      "bypassPermissions",
    ]);
  });

  it("drops an unknown permission mode and still accepts the note (Unknown permission mode is dropped)", () => {
    const result = parseAgentEvent(validRawEvent({ permissionMode: "yolo" }));
    expect(result).toEqual({ ok: true, event: validRawEvent() });
    expect(result.ok && "permissionMode" in result.event).toBe(false);
  });

  it("knows a reply as its own kind of note (Turn ends, session goes on)", () => {
    const result = parseAgentEvent(validRawEvent({ type: "reply_ready" }));
    expect(result.ok && result.event.type).toBe("reply_ready");
  });

  it("keeps the model and where the session runs (Model and place are kept)", () => {
    const result = parseAgentEvent(validRawEvent({ model: "claude-opus-5", runsIn: "desktop" }));
    expect(result.ok && [result.event.model, result.event.runsIn]).toEqual(["claude-opus-5", "desktop"]);
  });

  it("keeps a session name and a topic that are one plain line", () => {
    const result = parseAgentEvent(validRawEvent({ sessionName: "Hunger PR", topic: "Fix the sofa legs" }));
    expect(result.ok && [result.event.sessionName, result.event.topic]).toEqual([
      "Hunger PR",
      "Fix the sofa legs",
    ]);
  });

  it("keeps which of your computers a note came from, and that office's install id (one-office)", () => {
    const result = parseAgentEvent(validRawEvent({ device: "Home-PC", installId: "inst_0123456789abcdef" }));
    expect(result.ok && [result.event.device, result.event.installId]).toEqual([
      "Home-PC",
      "inst_0123456789abcdef",
    ]);
  });

  it("keeps a cloud environment's name and the start code (where a cloud request came from)", () => {
    const result = parseAgentEvent(validRawEvent({ cloudEnv: "Default", startedFrom: "remote_projects" }));
    expect(result.ok && [result.event.cloudEnv, result.event.startedFrom]).toEqual([
      "Default",
      "remote_projects",
    ]);
  });

  it("keeps the thread id of a Claude cloud thread (where the answer is)", () => {
    const result = parseAgentEvent(validRawEvent({ threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" }));
    expect(result.ok && result.event.threadId).toBe("cse_01ABCDEFGHJKMNPQRSTVWXYZ12");
  });

  it.each([
    ["threadId", "https://claude.ai/code/session_x"],
    ["threadId", "cse_short"],
    ["threadId", "cse_" + "a".repeat(41)],
    ["threadId", "session_01ABCDEFGHJKMNPQRSTVWXYZ12"],
    ["threadId", "cse_01ABC/../x1234"],
  ])("drops a thread id that is not exactly cse_ and letters or digits (%s)", (field, value) => {
    const result = parseAgentEvent(validRawEvent({ [field]: value }));
    expect(result.ok && result.event).not.toHaveProperty("threadId");
  });

  it("keeps the pull request a session opened, as owner/repo#number (spec: show-me-opens-pr-or-thread)", () => {
    const result = parseAgentEvent(validRawEvent({ pullRequest: "lcnunes09/parks-and-recs#246" }));
    expect(result.ok && result.event.pullRequest).toBe("lcnunes09/parks-and-recs#246");
  });

  it.each([
    "https://github.com/lcnunes09/parks-and-recs/pull/246",
    "lcnunes09/parks-and-recs",
    "lcnunes09/parks-and-recs#0",
    "lcnunes09/parks-and-recs#01",
    "lcnunes09/parks-and-recs#12345678",
    "lcnunes09/parks and recs#4",
    "a/b/c#4",
    "../x#4",
    "owner/..#4",
    "x/y#4\nother",
  ])("drops a pull request that is not exactly owner/repo#number (%s)", (value) => {
    const result = parseAgentEvent(validRawEvent({ pullRequest: value }));
    expect(result.ok && result.event).not.toHaveProperty("pullRequest");
  });

  it.each([
    ["cloudEnv", "two\nlines"],
    ["cloudEnv", "e".repeat(25)],
    ["cloudEnv", "https://x.example"],
    ["startedFrom", "s".repeat(33)],
    ["startedFrom", "remote projects"],
    ["startedFrom", "a/b"],
    ["startedFrom", ""],
    ["device", ""],
    ["device", "d".repeat(25)],
    ["device", "Laptop; rm"],
    ["device", " Laptop"],
    ["device", "Laptop "],
    ["installId", "x".repeat(65)],
    ["installId", "not an id!"],
    ["model", "Claude Opus!"],
    ["model", "x".repeat(65)],
    ["runsIn", "toaster"],
    ["workKind", "feature-x"],
    ["workKind", "Fix"],
    ["reporterBuild", -1],
    ["reporterBuild", 1.5],
    ["reporterBuild", "7"],
    ["reporterBuild", 1_000_000_000],
    ["sessionName", "two\nlines"],
    ["topic", "t".repeat(61)],
  ])("drops a %s that is not in the expected shape, and keeps the rest of the note", (field, value) => {
    const result = parseAgentEvent(validRawEvent({ [field]: value }));
    expect(result).toEqual({ ok: true, event: validRawEvent() });
  });

  it("shortens a thread title that is over 80 characters instead of dropping it", () => {
    const title = `Builder: ${"long ".repeat(30)}end`;
    const result = parseAgentEvent(validRawEvent({ sessionName: title }));
    const kept = result.ok ? result.event.sessionName : undefined;
    expect(kept).toBeDefined();
    expect((kept ?? "").length).toBeLessThanOrEqual(80);
    expect(kept?.startsWith("Builder: long long")).toBe(true);
    expect(kept?.endsWith("…")).toBe(true);
  });

  it("still drops an over-long thread title that looks like a secret", () => {
    const title = `sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789 ${"x".repeat(80)}`;
    const result = parseAgentEvent(validRawEvent({ sessionName: title }));
    expect(result).toEqual({ ok: true, event: validRawEvent() });
  });

  it("keeps the number of the reporter build that produced a note", () => {
    const result = parseAgentEvent(validRawEvent({ reporterBuild: 7 }));
    expect(result.ok && result.event.reporterBuild).toBe(7);
  });

  it("still refuses to carry a new field nobody allow-listed, next to the build number", () => {
    const result = parseAgentEvent(validRawEvent({ reporterBuild: 7, reporterPath: "/home/someone" }));
    expect(result).toEqual({ ok: true, event: validRawEvent({ reporterBuild: 7 }) });
  });

  it("keeps a kind from the fixed list", () => {
    const result = parseAgentEvent(validRawEvent({ workKind: "fix" }));
    expect(result.ok && result.event.workKind).toBe("fix");
  });

  it("drops a topic that looks like a secret (A topic that looks like a secret is dropped)", () => {
    const result = parseAgentEvent(
      validRawEvent({ topic: "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789" }),
    );
    expect(result).toEqual({ ok: true, event: validRawEvent() });
  });

  it("keeps a helper id on a hand-off", () => {
    const result = parseAgentEvent(validRawEvent({ type: "subagent_started", helper: "reviewer" }));
    expect(result.ok && result.event.helper).toBe("reviewer");
  });

  it("drops a helper that is not a plain id, and still accepts the note", () => {
    const result = parseAgentEvent(validRawEvent({ type: "subagent_started", helper: "rm -rf /" }));
    expect(result.ok && "helper" in result.event).toBe(false);
  });

  it("drops a helper on a note that is not a hand-off", () => {
    const result = parseAgentEvent(validRawEvent({ type: "tool_started", helper: "reviewer" }));
    expect(result.ok && "helper" in result.event).toBe(false);
  });
});

describe("isDeviceName", () => {
  it.each([
    ["Home-PC", true],
    ["DESKTOP-7Q2", true],
    ["Work laptop", true],
    ["", false],
    ["Laptop ", false],
    ["home-pc.local", false],
    ["x".repeat(25), false],
  ])("%s → %s", (name, ok) => {
    expect(isDeviceName(name)).toBe(ok);
  });
});

describe("the feature fact (work-pipeline)", () => {
  const base = {
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type: "prompt_received",
    occurredAt: "2026-12-07T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const featureOf = (feature: unknown) => {
    const result = parseAgentEvent({ ...base, feature });
    return result.ok ? result.event.feature : "refused";
  };

  it("keeps a branch topic of letters, numbers and dashes", () => {
    expect(featureOf("show-questions-in-needs-you")).toBe("show-questions-in-needs-you");
  });

  it("drops anything else, and never refuses the note for it", () => {
    for (const odd of ["Has Spaces", "a/b", "x".repeat(61), "", "UPPER", "tab\tbed"])
      expect(featureOf(odd)).toBeUndefined();
  });
});

describe("the branch fact (fix-thread-names-and-status)", () => {
  const base = {
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type: "prompt_received",
    occurredAt: "2026-12-07T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const branchOf = (branch: unknown) => {
    const result = parseAgentEvent({ ...base, branch });
    return result.ok ? result.event.branch : "refused";
  };

  it("keeps a plain branch name", () => {
    expect(branchOf("claude/project-thread-0p5qwz")).toBe("claude/project-thread-0p5qwz");
    expect(branchOf("release/v0.16.0")).toBe("release/v0.16.0");
  });

  it("drops anything else, and never refuses the note for it", () => {
    for (const odd of ["has space", 'quo"te', "x".repeat(81), "", "-leading", "tab\tbed", "a;b", "../etc"])
      expect(branchOf(odd)).toBeUndefined();
  });
});

describe("the session kind fact (fix-thread-names-and-status)", () => {
  const base = {
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type: "prompt_received",
    occurredAt: "2026-12-07T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const kindOf = (sessionKind: unknown) => {
    const result = parseAgentEvent({ ...base, sessionKind });
    return result.ok ? result.event.sessionKind : "refused";
  };

  it("keeps chat, and drops anything else without refusing the note", () => {
    expect(kindOf("chat")).toBe("chat");
    for (const odd of ["Chat", "thread", "", 1, true]) expect(kindOf(odd)).toBeUndefined();
  });
});

describe("the role fact (seat-threads-by-role)", () => {
  const base = {
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "parks-and-recs",
    type: "prompt_received",
    occurredAt: "2026-12-08T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const roleOf = (role: unknown) => {
    const result = parseAgentEvent({ ...base, role });
    return result.ok ? result.event.role : "refused";
  };

  it("keeps one of the eight roles in the closed list", () => {
    for (const role of [
      "spec writer",
      "ux designer",
      "builder",
      "quick fix",
      "reviewer",
      "qa tester",
      "release keeper",
      "generalist",
    ])
      expect(roleOf(role)).toBe(role);
  });

  it("drops anything else, and never refuses the note for it", () => {
    for (const odd of ["Builder", "janitor", "", "builder: more text", 7])
      expect(roleOf(odd)).toBeUndefined();
  });
});

describe("the stated project name fact (report-project-name-for-every-thread)", () => {
  const base = {
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "unknown",
    type: "prompt_received",
    occurredAt: "2026-12-23T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const nameOf = (projectName: unknown) => {
    const result = parseAgentEvent({ ...base, projectName });
    return result.ok ? result.event.projectName : "refused";
  };

  it("keeps a plain name", () => {
    expect(nameOf("Next game")).toBe("Next game");
    expect(nameOf("Lab: v2.1_beta")).toBe("Lab: v2.1_beta");
  });

  it("drops anything else, and never refuses the note for it", () => {
    for (const odd of ["<b>x</b>", "a".repeat(41), "", "unknown", "[x](y)", 7])
      expect(nameOf(odd)).toBeUndefined();
  });
});

describe("the followed library agent (shared-agent-library)", () => {
  const base = {
    schemaVersion: 1,
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "unknown",
    type: "prompt_received",
    occurredAt: "2026-12-23T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const read = (extra: Record<string, unknown>) => {
    const result = parseAgentEvent({ ...base, ...extra });
    return result.ok ? result.event : undefined;
  };

  it("keeps a plain name and a whole version", () => {
    expect(read({ agentName: "iOS builder", agentVersion: 3 })).toMatchObject({
      agentName: "iOS builder",
      agentVersion: 3,
    });
  });

  it.each([
    ["markup in the name", { agentName: "<b>x</b>", agentVersion: 3 }],
    ["a bar in the name", { agentName: "a|b", agentVersion: 3 }],
    ["a name over 40 characters", { agentName: "n".repeat(41), agentVersion: 3 }],
    ["a version of zero", { agentName: "x", agentVersion: 0 }],
    ["a version above the limit", { agentName: "x", agentVersion: 1_000_001 }],
    ["a fractional version", { agentName: "x", agentVersion: 1.5 }],
    ["a text version", { agentName: "x", agentVersion: "3" }],
  ])("drops %s as a whole pair and keeps the rest of the note", (_label, extra) => {
    const event = read(extra);
    expect(event).toBeDefined();
    expect(event).not.toHaveProperty("agentName");
    expect(event).not.toHaveProperty("agentVersion");
    expect(event).toMatchObject({ agentId: "generalist", type: "prompt_received" });
  });

  it("never keeps a name without a version, or a version without a name", () => {
    expect(read({ agentName: "iOS builder" })).not.toHaveProperty("agentName");
    expect(read({ agentVersion: 3 })).not.toHaveProperty("agentVersion");
  });
});

describe("the rules version a computer read", () => {
  const base = {
    eventId: "e1",
    agentId: "generalist",
    sessionId: "s1",
    project: "unknown",
    type: "prompt_received",
    occurredAt: "2026-12-26T10:00:00-07:00",
    source: "claude_code_hook",
  };
  const read = (extra: Record<string, unknown>) => {
    const result = parseAgentEvent({ ...base, ...extra });
    return result.ok ? result.event : undefined;
  };

  it("keeps a whole number", () => {
    expect(read({ rulesVersion: 10 })).toMatchObject({ rulesVersion: 10 });
  });

  it.each([0, -1, 1.5, "10", 100_001, null])("drops %j and keeps the rest of the note", (rulesVersion) => {
    const event = read({ rulesVersion });
    expect(event).toBeDefined();
    expect(event).not.toHaveProperty("rulesVersion");
  });
});
