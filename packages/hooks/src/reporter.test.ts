import { readFileSync } from "node:fs";
import { parseRoster } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import payloads from "./__fixtures__/hook-payloads.json" with { type: "json" };
import { DEFAULT_AGENT } from "./default-agent.ts";
import { runReporter, type ReporterDeps } from "./reporter.ts";

function deps(overrides: Partial<ReporterDeps> = {}): ReporterDeps & { send: ReturnType<typeof vi.fn> } {
  const send = vi.fn(() => Promise.resolve("sent" as const));
  return {
    hookName: "PreToolUse",
    readStdin: () => Promise.resolve(JSON.stringify(payloads.PreToolUse)),
    readOfficeEnv: () => `OFFICE_TOKEN=${"t".repeat(43)}\n`,
    readRoster: () => "agents:\n  - id: generalist\n  - id: reviewer\n",
    env: {},
    now: () => new Date("2026-12-04T15:00:00Z"),
    newId: () => "evt-1",
    projectFor: () => "parks-and-recs",
    send,
    ...overrides,
  } as ReporterDeps & { send: ReturnType<typeof vi.fn> };
}

describe("runReporter", () => {
  it("sends one note for a hook, to port 4317 with the office key", async () => {
    const d = deps();
    await runReporter(d);

    expect(d.send).toHaveBeenCalledWith(
      expect.objectContaining({ type: "tool_started", tool: "Bash", agentId: "generalist" }),
      { port: 4317, token: "t".repeat(43) },
    );
  });

  it("says where the session runs, from Claude Code's environment", async () => {
    const d = deps({ env: { CLAUDE_CODE_REMOTE: "true" } });
    await runReporter(d);
    expect(d.send.mock.calls[0]?.[0]).toMatchObject({ runsIn: "cloud" });
  });

  it("shares the topic only with OFFICE_SHARE_TOPIC=1 in the office's settings file", async () => {
    const prompt = () =>
      Promise.resolve(JSON.stringify({ ...payloads.UserPromptSubmit, prompt: "Fix the sofa" }));
    const token = `OFFICE_TOKEN=${"t".repeat(43)}\n`;
    const off = deps({ hookName: "UserPromptSubmit", readStdin: prompt });
    const on = deps({
      hookName: "UserPromptSubmit",
      readStdin: prompt,
      readOfficeEnv: () => `${token}OFFICE_SHARE_TOPIC=1\n`,
    });
    await runReporter(off);
    await runReporter(on);

    expect(off.send.mock.calls[0]?.[0]).not.toHaveProperty("topic");
    expect(on.send.mock.calls[0]?.[0]).toMatchObject({ topic: "Fix the sofa" });
  });

  it("follows OFFICE_PORT", async () => {
    const d = deps({ env: { OFFICE_PORT: "5000" } });
    await runReporter(d);
    expect(d.send.mock.calls[0]?.[1]).toEqual({ port: 5000, token: "t".repeat(43) });
  });

  it.each<[string, Partial<ReporterDeps>]>([
    [
      "the office has no key yet",
      {
        readOfficeEnv: () => {
          throw new Error("ENOENT");
        },
      },
    ],
    ["the key file is malformed", { readOfficeEnv: () => "nothing" }],
    ["stdin is not JSON", { readStdin: () => Promise.resolve("{not json") }],
    ["the hook is not one we report", { hookName: "PreCompact" }],
    [
      "the roster cannot be read",
      {
        readRoster: () => {
          throw new Error("EACCES");
        },
      },
    ],
  ])("sends nothing and never throws when %s", async (_label, overrides) => {
    const d = deps(overrides);
    await expect(runReporter(d)).resolves.toBeUndefined();
    expect(d.send).not.toHaveBeenCalled();
  });

  it("never throws even if sending itself fails", async () => {
    const d = deps({ send: () => Promise.reject(new Error("boom")) });
    await expect(runReporter(d)).resolves.toBeUndefined();
  });
});

describe("default character", () => {
  it("is on the real team roster", () => {
    const roster = parseRoster(readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8"));

    expect(roster.map((agent) => agent.id)).toContain(DEFAULT_AGENT);
  });
});
