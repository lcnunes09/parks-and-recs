import { describe, expect, it, vi } from "vitest";
import payloads from "./__fixtures__/hook-payloads.json" with { type: "json" };
import { CODEX } from "./codex-mapping.ts";
import { runReporter, type ReporterDeps } from "./reporter.ts";
import type { UsageTarget } from "./usage/read-usage.ts";

const SONNET = { "claude-sonnet-5-5": { input: 1_200, cacheWrite: 300, cacheRead: 9_000, output: 400 } };

function deps(hookName: string, payload: object, overrides: Partial<ReporterDeps> = {}) {
  const send = vi.fn((_note: object) => Promise.resolve("sent" as const));
  const readUsage = vi.fn((_target: UsageTarget) => ({ models: SONNET, latest: "claude-sonnet-5-5" }));
  const d: ReporterDeps = {
    hookName,
    readStdin: () => Promise.resolve(JSON.stringify(payload)),
    readOfficeEnv: () => `OFFICE_TOKEN=${"t".repeat(43)}\n`,
    readRoster: () => "agents:\n  - id: generalist\n  - id: reviewer\n",
    env: {},
    now: () => new Date("2026-12-07T15:00:00Z"),
    newId: () => "evt-1",
    projectFor: () => "parks-and-recs",
    send,
    readUsage,
    ...overrides,
  };
  return { d, send, readUsage };
}

const stop = { ...payloads.Stop, transcript_path: "/home/owner/.claude/projects/-x/abc123.jsonl" };

describe("runReporter sends token totals (spec: Token counts come from the session's own log)", () => {
  it("adds the session log's totals to the end-of-turn note", async () => {
    const { d, send, readUsage } = deps("Stop", stop);
    await runReporter(d);
    expect(readUsage).toHaveBeenCalledWith({
      path: stop.transcript_path,
      sessionId: "abc123",
      part: "main",
      main: true,
    });
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      type: "reply_ready",
      usage: { part: "main", models: SONNET, latest: "claude-sonnet-5-5" },
    });
  });

  it("adds a helper's own totals to its finish note (A helper's tokens are its own)", async () => {
    const helper = {
      ...payloads.SubagentStop,
      agent_transcript_path: "/home/owner/.claude/projects/-x/abc123/subagents/a.jsonl",
    };
    const { d, send, readUsage } = deps("SubagentStop", helper);
    await runReporter(d);
    expect(readUsage.mock.calls[0]?.[0]).toMatchObject({ part: "ag_01EXAMPLE", main: false });
    expect(send.mock.calls[0]?.[0]).toMatchObject({ helper: "reviewer", usage: { part: "ag_01EXAMPLE" } });
  });

  it("sends the note without totals when the log cannot be read (No log)", async () => {
    const { d, send } = deps("Stop", stop, { readUsage: () => undefined });
    await runReporter(d);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ type: "reply_ready" });
    expect(send.mock.calls[0]?.[0]).not.toHaveProperty("usage");
  });

  it("sends the note even when reading the log throws", async () => {
    const { d, send } = deps("Stop", stop, {
      readUsage: () => {
        throw new Error("EIO");
      },
    });
    await runReporter(d);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0]).not.toHaveProperty("usage");
  });

  it("never reads a log for other hooks", async () => {
    const { d, readUsage } = deps("PreToolUse", { ...payloads.PreToolUse, transcript_path: "/l/x.jsonl" });
    await runReporter(d);
    expect(readUsage).not.toHaveBeenCalled();
  });

  it("never reads a log for Codex (its log is not counted yet)", async () => {
    const { d, readUsage } = deps("Stop", stop, { tool: CODEX });
    await runReporter(d);
    expect(readUsage).not.toHaveBeenCalled();
  });

  it("sends a cloud session's totals through the relay (Cloud work counts too)", async () => {
    const sendToRelay = vi.fn((_note: object, _url: string) => Promise.resolve("sent" as const));
    const { d } = deps("Stop", stop, {
      env: { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example.workers.dev" },
      sendToRelay,
    });
    await runReporter(d);
    expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({
      usage: { part: "main", models: SONNET, latest: "claude-sonnet-5-5" },
    });
  });

  it("sends only numbers: no reply text, path or prompt reaches the note (Only numbers leave the log)", async () => {
    const { d, send } = deps("Stop", stop);
    await runReporter(d);
    const note = JSON.stringify(send.mock.calls[0]?.[0]);
    expect(note).not.toContain("CANARY");
    expect(note).not.toContain(".jsonl");
  });
});
