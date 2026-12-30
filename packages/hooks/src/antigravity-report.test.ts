import { describe, expect, it } from "vitest";
import { runAntigravityReporter } from "./antigravity-report.ts";

const ROSTER =
  "agents:\n  - id: generalist\n    kind: main-session\n  - id: builder\n    kind: claude-code-subagent\n";
const ENV = `OFFICE_TOKEN=${"a".repeat(48)}\n`;

function harness(stdin: string, over: Partial<Parameters<typeof runAntigravityReporter>[0]> = {}) {
  const sent: object[] = [];
  const stdout: string[] = [];
  let envReads = 0;
  const run = () =>
    runAntigravityReporter({
      hookName: "PreToolUse",
      runsIn: "desktop",
      readStdin: () => Promise.resolve(stdin),
      readOfficeEnv: () => {
        envReads += 1;
        return ENV;
      },
      readRoster: () => ROSTER,
      env: {},
      now: () => new Date("2026-12-29T10:00:00-07:00"),
      newId: () => "evt-1",
      projectFor: () => "parks-and-recs",
      send: (note) => {
        sent.push(note);
        return Promise.resolve("sent");
      },
      writeStdout: (text) => stdout.push(text),
      ...over,
    });
  return { run, sent, stdout, envReads: () => envReads };
}

describe("runAntigravityReporter", () => {
  it("sends the normalized event and prints valid empty JSON on stdout", async () => {
    const h = harness(
      JSON.stringify({ conversationId: "c1", cwd: "/repo/parks-and-recs", toolCall: { name: "read_file" } }),
    );
    await h.run();
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0]).toMatchObject({ source: "antigravity_hook", type: "tool_started", tool: "read_file" });
    expect(h.stdout).toEqual(["{}\n"]);
  });

  it("short-circuits mid-turn PreInvocation without reading office.env or sending", async () => {
    const h = harness(
      JSON.stringify({ conversationId: "c1", cwd: "/repo/parks-and-recs", invocationNum: 2 }),
      { hookName: "PreInvocation" },
    );
    await h.run();
    expect(h.envReads()).toBe(0);
    expect(h.sent).toEqual([]);
    expect(h.stdout).toEqual(["{}\n"]);
  });

  it("always prints {} and never throws on malformed JSON, missing token, or closed office", async () => {
    const bad = harness("{ nope");
    await expect(bad.run()).resolves.toBeUndefined();
    expect(bad.stdout).toEqual(["{}\n"]);

    const noToken = harness(JSON.stringify({ conversationId: "c1", cwd: "/a" }), {
      readOfficeEnv: () => "",
    });
    await noToken.run();
    expect(noToken.sent).toEqual([]);
    expect(noToken.stdout).toEqual(["{}\n"]);

    const down = harness(JSON.stringify({ conversationId: "c1", cwd: "/a" }), {
      send: () => Promise.reject(new Error("ECONNREFUSED")),
    });
    await expect(down.run()).resolves.toBeUndefined();
    expect(down.stdout).toEqual(["{}\n"]);
  });
});
