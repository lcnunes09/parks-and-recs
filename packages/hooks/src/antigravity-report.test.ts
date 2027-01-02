import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fileHandoffStore, runAntigravityReporter } from "./antigravity-report.ts";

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

  it("runs and prints {} when invoked through a symlink (like ~/.parks-and-recs/current)", () => {
    const dir = mkdtempSync(join(tmpdir(), "ag-symlink-"));
    try {
      const link = join(dir, "antigravity-report.ts");
      symlinkSync(fileURLToPath(new URL("./antigravity-report.ts", import.meta.url)), link);
      const out = execFileSync(process.execPath, [link, "SessionStart", "parks-and-recs-reporter"], {
        input: "{}",
        encoding: "utf8",
      });
      expect(out).toBe("{}\n");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("hands the parent invoke_subagent TypeName and Role title to the next child SessionStart in the same project", async () => {
    const queue: { project: string; role?: string; title?: string; at: number }[] = [];
    const handoff = {
      record: (project: string, role: string | undefined, at: number, title?: string) => {
        queue.push({
          project,
          ...(role !== undefined ? { role } : {}),
          ...(title !== undefined ? { title } : {}),
          at,
        });
      },
      claim: (project: string) => {
        const idx = queue.findIndex((e) => e.project === project);
        if (idx === -1) return undefined;
        const found = queue.splice(idx, 1)[0];
        return found === undefined
          ? undefined
          : {
              ...(found.role !== undefined ? { role: found.role } : {}),
              ...(found.title !== undefined ? { title: found.title } : {}),
            };
      },
    };
    const parent = harness(
      JSON.stringify({
        conversationId: "parent-1",
        cwd: "/repo/parks-and-recs",
        toolCall: {
          name: "invoke_subagent",
          args: { TypeName: "builder", Role: "Hire Cards Builder", Prompt: "secret" },
        },
      }),
      { hookName: "PreToolUse", handoff },
    );
    await parent.run();
    expect(parent.sent[0]).toMatchObject({
      type: "subagent_started",
      helper: "builder",
      sessionName: "Hire Cards Builder",
    });

    const child = harness(JSON.stringify({ conversationId: "child-1", cwd: "/repo/parks-and-recs" }), {
      hookName: "SessionStart",
      handoff,
    });
    await child.run();
    expect(child.sent[0]).toMatchObject({
      type: "session_started",
      role: "builder",
      sessionName: "Hire Cards Builder",
    });
  });

  it("hands a non-roster invoke_subagent (image-generator) Role title to the next child SessionStart without forging a role", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ag-handoff-title-only-"));
    try {
      const handoff = fileHandoffStore(join(dir, "handoff.json"));
      const parent = harness(
        JSON.stringify({
          conversationId: "parent-2",
          cwd: "/repo/parks-and-recs",
          toolCall: {
            name: "invoke_subagent",
            args: { TypeName: "image-generator", Role: "Image Generator", Prompt: "secret" },
          },
        }),
        { hookName: "PreToolUse", handoff },
      );
      await parent.run();
      expect(parent.sent[0]).toMatchObject({
        type: "tool_started",
        tool: "invoke_subagent",
        sessionName: "Image Generator",
      });
      expect(parent.sent[0]).not.toHaveProperty("helper");

      const child = harness(JSON.stringify({ conversationId: "child-2", cwd: "/repo/parks-and-recs" }), {
        hookName: "SessionStart",
        handoff,
      });
      await child.run();
      expect(child.sent[0]).toMatchObject({
        type: "session_started",
        sessionName: "Image Generator",
      });
      expect(child.sent[0]).not.toHaveProperty("role");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("hands a valid non-roster role tag (quick-fix) and Role title to the next child SessionStart without forging helper", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ag-handoff-quick-fix-"));
    try {
      const handoff = fileHandoffStore(join(dir, "handoff.json"));
      const parent = harness(
        JSON.stringify({
          conversationId: "parent-3",
          cwd: "/repo/parks-and-recs",
          toolCall: {
            name: "invoke_subagent",
            args: { TypeName: "quick-fix", Role: "PR 581 CI Fix", Prompt: "secret" },
          },
        }),
        { hookName: "PreToolUse", handoff },
      );
      await parent.run();
      expect(parent.sent[0]).toMatchObject({
        type: "tool_started",
        tool: "invoke_subagent",
        sessionName: "PR 581 CI Fix",
      });
      expect(parent.sent[0]).not.toHaveProperty("helper");

      const child = harness(JSON.stringify({ conversationId: "child-3", cwd: "/repo/parks-and-recs" }), {
        hookName: "SessionStart",
        handoff,
      });
      await child.run();
      expect(child.sent[0]).toMatchObject({
        type: "session_started",
        role: "quick fix",
        sessionName: "PR 581 CI Fix",
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("hands a valid non-roster role tag (quick-fix) to the next child SessionStart even when Role title is omitted", async () => {
    const dir = mkdtempSync(join(tmpdir(), "ag-handoff-quick-fix-no-title-"));
    try {
      const handoff = fileHandoffStore(join(dir, "handoff.json"));
      const parent = harness(
        JSON.stringify({
          conversationId: "parent-4",
          cwd: "/repo/parks-and-recs",
          toolCall: {
            name: "invoke_subagent",
            args: { TypeName: "quick-fix", Prompt: "secret" },
          },
        }),
        { hookName: "PreToolUse", handoff },
      );
      await parent.run();
      expect(parent.sent[0]).toMatchObject({
        type: "tool_started",
        tool: "invoke_subagent",
      });
      expect(parent.sent[0]).not.toHaveProperty("helper");

      const child = harness(JSON.stringify({ conversationId: "child-4", cwd: "/repo/parks-and-recs" }), {
        hookName: "SessionStart",
        handoff,
      });
      await child.run();
      expect(child.sent[0]).toMatchObject({
        type: "session_started",
        role: "quick fix",
      });
      expect(child.sent[0]).not.toHaveProperty("sessionName");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("fileHandoffStore", () => {
  it("records, claims once per project, expires stale entries, and ignores invalid files", () => {
    const dir = mkdtempSync(join(tmpdir(), "ag-handoff-"));
    try {
      const path = join(dir, "handoff.json");
      const store = fileHandoffStore(path);
      expect(store.claim("parks-and-recs", 1_000)).toBeUndefined();

      store.record("parks-and-recs", "spec writer", 1_000, "Hire Cards Spec");
      store.record("other-project", "builder", 1_000);
      expect(store.claim("parks-and-recs", 2_000)).toEqual({
        role: "spec writer",
        title: "Hire Cards Spec",
      });
      expect(store.claim("parks-and-recs", 2_500)).toBeUndefined();
      // Expired after 15 seconds.
      expect(store.claim("other-project", 20_000)).toBeUndefined();

      writeFileSync(path, "{bad json", "utf8");
      expect(store.claim("parks-and-recs", 25_000)).toBeUndefined();
      writeFileSync(path, JSON.stringify({ not: "an array" }), "utf8");
      expect(store.claim("parks-and-recs", 25_000)).toBeUndefined();
      writeFileSync(path, JSON.stringify([{ project: 1, role: "builder", at: 25_000 }]), "utf8");
      expect(store.claim("parks-and-recs", 25_000)).toBeUndefined();
      writeFileSync(path, JSON.stringify([{ project: "parks-and-recs", at: 25_000 }]), "utf8");
      expect(store.claim("parks-and-recs", 25_000)).toBeUndefined();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
