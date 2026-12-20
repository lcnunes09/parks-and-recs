import { describe, expect, it, vi } from "vitest";
import type { OfficeReply, OfficeRequest } from "./answer-hook.ts";
import { MODEL_TOOL } from "@parks-and-recs/core";
import { ASK, denial, helperModel, runModelGate, type ModelGateDeps } from "./model-gate.ts";

const TOKEN = "t".repeat(43);
const ON = `OFFICE_TOKEN=${TOKEN}\nOFFICE_ANSWERS=on\n`;
const ROSTER = "agents:\n  - id: generalist\n  - id: reviewer\n    definition: team/agents/reviewer.md\n";
const CANARY = "PROMPT-CANARY-never-sent";

const payload = (toolInput: object, tool = "Agent") =>
  JSON.stringify({
    session_id: "abc123",
    cwd: "/home/owner/code/parks-and-recs",
    hook_event_name: "PreToolUse",
    tool_name: tool,
    tool_input: { description: "help", prompt: CANARY, ...toolInput },
  });

function deps(replies: OfficeReply[], overrides: Partial<ModelGateDeps> = {}) {
  let clock = Date.UTC(2026, 11, 8, 15);
  const asked: OfficeRequest[] = [];
  const ask = vi.fn((request: OfficeRequest) => {
    asked.push(request);
    if (request.path.endsWith("/answer")) clock += 25_000;
    return Promise.resolve(replies.shift());
  });
  const all: ModelGateDeps = {
    readStdin: () => Promise.resolve(payload({ model: "opus" })),
    readOfficeEnv: () => ON,
    readRoster: () => ROSTER,
    readDefinition: () => "---\nmodel: claude-sonnet-5-5\n---\n",
    env: {},
    now: () => new Date(clock),
    projectFor: () => "parks-and-recs",
    ask,
    ...overrides,
  };
  return { all, asked };
}

const notApproved: OfficeReply = { status: 200, body: { approved: false } };
const opened: OfficeReply = { status: 201, body: { id: "q1" } };

describe("helperModel", () => {
  it("takes the model the agent chose, then the helper's definition, else nothing (it inherits)", () => {
    const roster = [{ id: "reviewer", definition: "team/agents/reviewer.md" }];
    const read = () => "---\nmodel: claude-fable-5-2\n---\n";
    expect(helperModel({ model: "opus", subagent_type: "reviewer" }, roster, read)).toBe("opus");
    expect(helperModel({ model: "claude-opus-5-5[1m]" }, roster, read)).toBe("claude-opus-5-5");
    expect(helperModel({ subagent_type: "reviewer" }, roster, read)).toBe("claude-fable-5-2");
    expect(helperModel({ subagent_type: "Explore" }, roster, read)).toBeUndefined();
    expect(helperModel({ model: "<x>" }, roster, read)).toBe("unknown");
  });
});

describe("runModelGate (spec: Ask before a bigger model)", () => {
  it("Sonnet needs no question: prints nothing and asks no one", async () => {
    const { all, asked } = deps([], { readStdin: () => Promise.resolve(payload({ model: "sonnet" })) });
    expect(await runModelGate(all)).toBeUndefined();
    expect(asked).toEqual([]);
  });

  it("lets a helper that inherits its starter's model through (the alert covers the starter)", async () => {
    const { all, asked } = deps([], {
      readStdin: () => Promise.resolve(payload({ subagent_type: "Explore" })),
    });
    expect(await runModelGate(all)).toBeUndefined();
    expect(asked).toEqual([]);
  });

  it("ignores tools other than starting a helper", async () => {
    const { all } = deps([], { readStdin: () => Promise.resolve(payload({ model: "opus" }, "Bash")) });
    expect(await runModelGate(all)).toBeUndefined();
  });

  it("names the thread and project it knows, so a thread or project approval can apply", async () => {
    const { all, asked } = deps([{ status: 200, body: { approved: true } }]);
    await runModelGate(all);
    expect(asked[0]?.path).toContain("&session=abc123&project=parks-and-recs");
  });

  it("leaves out a project it cannot tell, so a project approval does not apply and the question is asked", async () => {
    const { all, asked } = deps([{ status: 200, body: { approved: false } }], {
      projectFor: () => "unknown",
    });
    await runModelGate(all);
    expect(asked[0]?.path).not.toContain("project=");
    expect(asked[0]?.path).toContain("session=abc123");
  });

  it("lets a standing approval through without a question", async () => {
    const { all, asked } = deps([{ status: 200, body: { approved: true } }]);
    expect(await runModelGate(all)).toBeUndefined();
    expect(asked).toHaveLength(1);
    expect(asked[0]?.path).toBe(
      "/model-approvals?agent=generalist&model=opus&session=abc123&project=parks-and-recs",
    );
  });

  it("Asking: puts the question in Needs you with the model, never the prompt, and Approve lets it start", async () => {
    const { all, asked } = deps([
      notApproved,
      opened,
      { status: 204, body: undefined },
      { status: 200, body: { behavior: "allow" } },
    ]);
    expect(await runModelGate(all)).toBeUndefined();
    expect(asked[1]).toEqual({
      method: "POST",
      path: "/questions",
      body: { agentId: "generalist", sessionId: "abc123", tool: MODEL_TOOL, preview: "opus" },
      timeoutMs: 2_000,
    });
    expect(JSON.stringify(asked)).not.toContain(CANARY);
  });

  it("Deny: the helper does not start, and the agent is told why", async () => {
    const { all } = deps([notApproved, opened, { status: 200, body: { behavior: "deny" } }]);
    expect(await runModelGate(all)).toBe(denial("opus", "generalist"));
    expect(JSON.parse(denial("opus", "generalist"))).toEqual({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          "The owner has not approved Opus for generalist. Use Sonnet 5.5, or ask the owner.",
      },
    });
  });

  it.each([
    ["the office is closed", [undefined]],
    ["the office refuses the key", [{ status: 401, body: {} }]],
    ["the question closes unanswered", [notApproved, opened, { status: 410, body: {} }]],
    ["the office sends something odd", [notApproved, { status: 201, body: { id: "../x" } }]],
  ] as [string, OfficeReply[]][])(
    "Office closed: asks in Claude Code's own prompt when %s",
    async (_, replies) => {
      const { all } = deps(replies);
      expect(await runModelGate(all)).toBe(ASK);
    },
  );

  it("asks in Claude Code's own prompt when answering from the office is off", async () => {
    const { all, asked } = deps([notApproved], { readOfficeEnv: () => `OFFICE_TOKEN=${TOKEN}\n` });
    expect(await runModelGate(all)).toBe(ASK);
    expect(asked).toHaveLength(1);
  });

  it("asks in Claude Code's own prompt when there is no office on this computer, or in the cloud", async () => {
    expect(
      await runModelGate(
        deps([], {
          readOfficeEnv: () => {
            throw new Error("no file");
          },
        }).all,
      ),
    ).toBe(ASK);
    expect(await runModelGate(deps([], { env: { CLAUDE_CODE_REMOTE: "true" } }).all)).toBe(ASK);
  });

  it("asks when it cannot wait any longer", async () => {
    const waits: OfficeReply[] = Array.from({ length: 40 }, () => ({ status: 204, body: undefined }));
    const { all } = deps([notApproved, opened, ...waits]);
    expect(await runModelGate(all)).toBe(ASK);
  });

  it("asks when the hook input is not what it expects", async () => {
    expect(await runModelGate(deps([], { readStdin: () => Promise.resolve("not json") }).all)).toBe(ASK);
  });
});
