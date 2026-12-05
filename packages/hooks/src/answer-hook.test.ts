import { describe, expect, it, vi } from "vitest";
import payloads from "./__fixtures__/hook-payloads.json" with { type: "json" };
import {
  answersOn,
  decision,
  runAnswerHook,
  WAIT_LIMIT_MS,
  type AnswerDeps,
  type OfficeReply,
  type OfficeRequest,
} from "./answer-hook.ts";

const TOKEN = "t".repeat(43);
const ON = `OFFICE_TOKEN=${TOKEN}\nOFFICE_ANSWERS=on\n`;

/** A fake office that answers the hook's calls in turn; the clock moves 25 s per wait. */
function deps(replies: OfficeReply[], overrides: Partial<AnswerDeps> = {}) {
  let clock = Date.UTC(2026, 11, 5, 15);
  const asked: OfficeRequest[] = [];
  const ask = vi.fn((request: OfficeRequest) => {
    asked.push(request);
    if (request.method === "GET") clock += 25_000;
    return Promise.resolve(replies.shift());
  });
  const all: AnswerDeps = {
    readStdin: () => Promise.resolve(JSON.stringify(payloads.PermissionRequest)),
    readOfficeEnv: () => ON,
    readRoster: () => "agents:\n  - id: generalist\n",
    env: {},
    now: () => new Date(clock),
    projectFor: () => "parks-and-recs",
    ask,
    ...overrides,
  };
  return { all, asked, ask };
}

const opened: OfficeReply = { status: 201, body: { id: "abc123" } };

describe("runAnswerHook", () => {
  it("asks the office with the command as the preview, then prints your Approve (Approve a command)", async () => {
    const { all, asked } = deps([
      opened,
      { status: 204, body: undefined },
      { status: 200, body: { behavior: "allow" } },
    ]);

    expect(await runAnswerHook(all)).toBe(decision("allow"));
    expect(asked[0]).toEqual({
      method: "POST",
      path: "/questions",
      body: { agentId: "generalist", sessionId: "abc123", tool: "Bash", preview: "rm -rf CANARY-build" },
      timeoutMs: 2_000,
    });
    expect(asked.slice(1).map((r) => r.path)).toEqual([
      "/questions/abc123/answer",
      "/questions/abc123/answer",
    ]);
  });

  it("prints Claude Code's deny decision on Deny (Deny a change)", async () => {
    const { all } = deps([opened, { status: 200, body: { behavior: "deny" } }]);
    expect(JSON.parse((await runAnswerHook(all)) ?? "")).toEqual({
      hookSpecificOutput: { hookEventName: "PermissionRequest", decision: { behavior: "deny" } },
    });
  });

  it("prints nothing when the office is not running (Office closed)", async () => {
    const { all } = deps([undefined]);
    expect(await runAnswerHook(all)).toBeUndefined();
  });

  it("prints nothing when nobody answers in time (No answer in time)", async () => {
    const { all, asked } = deps([opened, ...Array<OfficeReply>(100).fill({ status: 204, body: undefined })]);
    expect(await runAnswerHook(all)).toBeUndefined();
    expect(asked.length - 1).toBe(Math.ceil(WAIT_LIMIT_MS / 25_000));
  });

  it("prints nothing when the question closed, or the office goes away, or replies oddly", async () => {
    for (const reply of [
      { status: 410, body: { status: "closed" } },
      undefined,
      { status: 200, body: { behavior: "maybe" } },
      { status: 200, body: null },
    ]) {
      const { all } = deps([opened, reply]);
      expect(await runAnswerHook(all)).toBeUndefined();
    }
  });

  it("does nothing at all when switched off, without a key, in the cloud, or on a broken payload (Switched off)", async () => {
    for (const overrides of [
      { readOfficeEnv: () => `OFFICE_TOKEN=${TOKEN}\n` },
      { readOfficeEnv: () => "OFFICE_ANSWERS=on\n" },
      { env: { CLAUDE_CODE_REMOTE: "true" } },
      { readStdin: () => Promise.resolve("not json") },
      {
        readStdin: () =>
          Promise.resolve(JSON.stringify({ ...payloads.PermissionRequest, tool_name: undefined })),
      },
    ] satisfies Partial<AnswerDeps>[]) {
      const { all, ask } = deps([opened, { status: 200, body: { behavior: "allow" } }], overrides);
      expect(await runAnswerHook(all)).toBeUndefined();
      expect(ask).not.toHaveBeenCalled();
    }
  });

  it("refuses an odd question id from the office", async () => {
    const { all } = deps([
      { status: 201, body: { id: "../../x" } },
      { status: 200, body: { behavior: "allow" } },
    ]);
    expect(await runAnswerHook(all)).toBeUndefined();
  });

  it("hides a command that looks like a secret", async () => {
    const secret = {
      ...payloads.PermissionRequest,
      tool_input: { command: "export TOKEN=ghp_abcdefghijklmnopqrstuvwxyz0123" },
    };
    const { all, asked } = deps([undefined], { readStdin: () => Promise.resolve(JSON.stringify(secret)) });
    await runAnswerHook(all);
    expect(asked[0]?.body).toMatchObject({ preview: "hidden: looks like a secret" });
  });
});

describe("answersOn", () => {
  it("is on only for an exact OFFICE_ANSWERS=on line", () => {
    expect(answersOn(ON)).toBe(true);
    expect(answersOn("OFFICE_ANSWERS=yes")).toBe(false);
  });
});
