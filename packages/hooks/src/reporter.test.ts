import { readFileSync } from "node:fs";
import { parseRoster } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import payloads from "./__fixtures__/hook-payloads.json" with { type: "json" };
import codexPayloads from "./__fixtures__/codex-payloads.json" with { type: "json" };
import { CODEX, CODEX_AGENT } from "./codex-mapping.ts";
import { DEFAULT_AGENT } from "./default-agent.ts";
import { runReporter, type ReporterDeps } from "./reporter.ts";
import { projectSettings } from "./settings.ts";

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

describe("runReporter for Codex (add-codex-agent)", () => {
  const codex = (overrides: Partial<ReporterDeps> = {}) =>
    deps({
      tool: CODEX,
      readStdin: () => Promise.resolve(JSON.stringify(codexPayloads.PreToolUse)),
      ...overrides,
    });

  it("A Codex session shows on its teammate: sends a Codex note for the Codex teammate to the same office", async () => {
    const d = codex();
    await runReporter(d);
    expect(d.send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "tool_started",
        tool: "Bash",
        agentId: CODEX_AGENT,
        source: "codex_hook",
      }),
      { port: 4317, token: "t".repeat(43) },
    );
  });

  it("A Codex helper named like a roster character still shows on the Codex teammate", async () => {
    const d = codex({
      hookName: "SubagentStart",
      readStdin: () => Promise.resolve(JSON.stringify(codexPayloads.SubagentStart)),
    });
    await runReporter(d);
    expect(d.send.mock.calls[0]?.[0]).toMatchObject({ agentId: CODEX_AGENT });
    expect(d.send.mock.calls[0]?.[0]).not.toHaveProperty("helper");
  });

  it("A Codex prompt is never sent, even with OFFICE_SHARE_TOPIC=1", async () => {
    const d = codex({
      hookName: "UserPromptSubmit",
      readStdin: () => Promise.resolve(JSON.stringify(codexPayloads.UserPromptSubmit)),
      readOfficeEnv: () => `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_SHARE_TOPIC=1\n`,
    });
    await runReporter(d);
    expect(JSON.stringify(d.send.mock.calls[0]?.[0])).not.toContain("CANARY");
  });

  it("The office is closed while Codex works: the reporter stays quiet and never throws", async () => {
    const d = codex({ send: vi.fn(() => Promise.reject(new Error("ECONNREFUSED"))) });
    await expect(runReporter(d)).resolves.toBeUndefined();
  });

  it("Work in the Windows app shows on the Codex teammate: the note says it runs in the desktop app", async () => {
    const d = codex({ runsIn: "desktop" });
    await runReporter(d);
    expect(d.send.mock.calls[0]?.[0]).toMatchObject({ agentId: CODEX_AGENT, runsIn: "desktop" });
  });

  it("does nothing without an office key", async () => {
    const d = codex({ readOfficeEnv: () => "" });
    await runReporter(d);
    expect(d.send).not.toHaveBeenCalled();
  });
});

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
    const d = deps({ env: { CLAUDE_CODE_BRIDGE_SESSION_ID: "session_abc" } });
    await runReporter(d);
    expect(d.send.mock.calls[0]?.[0]).toMatchObject({ runsIn: "remote-control" });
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

  describe("the committed hooks (cloud only)", () => {
    it("on your own computer: does nothing, because your own reporter already sends the note", async () => {
      const d = deps({ cloudOnly: true });
      await runReporter(d);
      expect(d.send).not.toHaveBeenCalled();
    });

    it("in a cloud session: posts to the relay as usual", async () => {
      const sendToRelay = vi.fn((_note: object, _url: string) => Promise.resolve("sent" as const));
      const d = deps({
        cloudOnly: true,
        env: { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example.workers.dev" },
        sendToRelay,
      });
      await runReporter(d);
      expect(sendToRelay).toHaveBeenCalledOnce();
    });
  });

  describe("remembering who the cloud thread is (for release requests)", () => {
    const cloud = { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example.workers.dev" };

    it("hands the session, project and role of each cloud note to the memory, and nothing else", async () => {
      const remembered: object[] = [];
      const d = deps({
        hookName: "UserPromptSubmit",
        readStdin: () =>
          Promise.resolve(
            JSON.stringify({ ...payloads.UserPromptSubmit, prompt: "Role: Release keeper\nShip it" }),
          ),
        cloudOnly: true,
        env: cloud,
        sendToRelay: vi.fn(() => Promise.resolve("sent" as const)),
        rememberSession: (session) => remembered.push(session),
      });
      await runReporter(d);

      expect(remembered).toHaveLength(1);
      expect(Object.keys(remembered[0] ?? {}).sort()).toEqual(["project", "role", "sessionId"]);
      expect(remembered[0]).toMatchObject({ role: "release keeper" });
    });

    it("does not remember anything on your own computer, where the office is next door", async () => {
      const remembered: object[] = [];
      const d = deps({ rememberSession: (session) => remembered.push(session) });
      await runReporter(d);
      expect(remembered).toEqual([]);
    });

    it("never lets a memory that fails stop the note from being sent", async () => {
      const sendToRelay = vi.fn(() => Promise.resolve("sent" as const));
      const d = deps({
        cloudOnly: true,
        env: cloud,
        sendToRelay,
        rememberSession: () => {
          throw new Error("disk full");
        },
      });
      await runReporter(d);
      expect(sendToRelay).toHaveBeenCalledOnce();
    });
  });

  describe("the outside hooks (a session that opens above the repository)", () => {
    const cloudEnv = { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example.workers.dev" };
    const outside = (readProjectSettings?: () => string) => {
      const sendToRelay = vi.fn((_note: object, _url: string) => Promise.resolve("sent" as const));
      const d = deps({
        cloudOnly: true,
        outside: true,
        ...(readProjectSettings === undefined ? {} : { readProjectSettings }),
        env: cloudEnv,
        sendToRelay,
      });
      return { d, sendToRelay };
    };

    it("posts to the relay when the session's own folder has no settings", async () => {
      const { d, sendToRelay } = outside(() => {
        throw new Error("no file");
      });
      await runReporter(d);
      expect(sendToRelay).toHaveBeenCalledOnce();
    });

    it("posts to the relay when it can't read the session's settings at all", async () => {
      const { d, sendToRelay } = outside();
      await runReporter(d);
      expect(sendToRelay).toHaveBeenCalledOnce();
    });

    it("stays quiet when the session opened inside the repository, whose own hooks already send", async () => {
      const { d, sendToRelay } = outside(() => projectSettings());
      await runReporter(d);
      expect(sendToRelay).not.toHaveBeenCalled();
    });

    // Claude Code keeps each session's transcript under a folder named after the folder the session opened in.
    const startedIn = (folder: string) =>
      Promise.resolve(
        JSON.stringify({
          ...payloads.PreToolUse,
          cwd: "/home/user/parks-and-recs",
          transcript_path: `/root/.claude/projects/${folder}/abc123.jsonl`,
        }),
      );

    it("Moved into the repository: a thread that opened above it keeps reporting after it works inside it", async () => {
      const { d, sendToRelay } = outside(() => projectSettings());
      await runReporter({
        ...d,
        repoFolder: "/home/user/parks-and-recs",
        readStdin: () => startedIn("-home-user"),
      });
      expect(sendToRelay).toHaveBeenCalledOnce();
    });

    it("Opened inside the repository: stays quiet, because the repository's own hooks were loaded and send", async () => {
      const { d, sendToRelay } = outside(() => "{}");
      await runReporter({
        ...d,
        repoFolder: "/home/user/parks-and-recs",
        readStdin: () => startedIn("-home-user-parks-and-recs"),
      });
      expect(sendToRelay).not.toHaveBeenCalled();
    });

    it("on your own computer: does nothing", async () => {
      const d = deps({ cloudOnly: true, outside: true, readProjectSettings: () => "{}" });
      await runReporter(d);
      expect(d.send).not.toHaveBeenCalled();
    });
  });

  describe("in a cloud session", () => {
    const cloudEnv = { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example.workers.dev" };
    const cloud = (overrides: Partial<ReporterDeps> = {}) => {
      const sendToRelay = vi.fn((_note: object, _url: string) => Promise.resolve("sent" as const));
      const d = deps({
        env: cloudEnv,
        readOfficeEnv: () => {
          throw new Error("ENOENT: there is no office in the cloud");
        },
        sendToRelay,
        ...overrides,
      });
      return { d, sendToRelay };
    };

    it("A cloud thread starts working: posts to the relay, with no key (the cloud adds it on the way out)", async () => {
      const { d, sendToRelay } = cloud();
      await runReporter(d);

      expect(d.send).not.toHaveBeenCalled();
      expect(sendToRelay).toHaveBeenCalledWith(
        expect.objectContaining({ type: "tool_started", runsIn: "cloud" }),
        "https://relay.example.workers.dev/notes",
      );
    });

    it("A thread on your phone: a cloud main session reports as Sam, like a session on your computer", async () => {
      const { d, sendToRelay } = cloud();
      await runReporter(d);
      expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ agentId: DEFAULT_AGENT });
    });

    describe("a thread's role from its session log (find-thread-role-reliably)", () => {
      const message = 'Thread title: "Builder: Fix"\n  Role: Builder\n  Feature: fix-it\nsecret hunter2';
      const sessionLog = (read: string | undefined = message) => {
        const seen = new Set<string>();
        return {
          seen,
          firstMessage: vi.fn((): string | undefined => read),
          isRead: (id: string) => seen.has(id),
          markRead: (id: string) => void seen.add(id),
        };
      };
      const later = (
        log: Omit<ReturnType<typeof sessionLog>, "firstMessage"> &
          Pick<NonNullable<ReporterDeps["sessionLog"]>, "firstMessage">,
        hookName = "PreToolUse",
      ) =>
        cloud({
          hookName,
          readStdin: () => Promise.resolve(JSON.stringify(payloads[hookName as "PreToolUse"])),
          sessionLog: log,
        });

      it("a later note names the role, for a thread whose first prompt was handled by an older reporter", async () => {
        const { d, sendToRelay } = later(sessionLog());
        await runReporter(d);
        expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ role: "builder", feature: "fix-it" });
        expect(JSON.stringify(sendToRelay.mock.calls[0]?.[0])).not.toContain("hunter2");
      });

      it("reads the log once: after the role is sent, later notes do not read it again", async () => {
        const log = sessionLog();
        await runReporter(later(log).d);
        await runReporter(later(log).d);
        expect(log.firstMessage).toHaveBeenCalledTimes(1);
      });

      it("a thread that named no role is looked at once on a later note, then left alone", async () => {
        const log = sessionLog("Please fix it.");
        await runReporter(later(log).d);
        await runReporter(later(log).d);
        expect(log.firstMessage).toHaveBeenCalledTimes(1);
      });

      it("a prompt that names the role needs no log, and later notes do not read it", async () => {
        const log = sessionLog();
        const prompt = cloud({
          hookName: "UserPromptSubmit",
          readStdin: () =>
            Promise.resolve(
              JSON.stringify({ ...payloads.UserPromptSubmit, prompt: "Role: Builder\nFeature: fix-it" }),
            ),
          sessionLog: log,
        });
        await runReporter(prompt.d);
        await runReporter(later(log).d);
        expect(log.firstMessage).not.toHaveBeenCalled();
      });

      it("a prompt without a role does not use up the one look: the log may not be written yet", async () => {
        const log = sessionLog();
        const prompt = cloud({
          hookName: "UserPromptSubmit",
          readStdin: () => Promise.resolve(JSON.stringify({ ...payloads.UserPromptSubmit, prompt: "hello" })),
          sessionLog: log,
        });
        await runReporter(prompt.d);
        expect(log.seen.size).toBe(0);
        await runReporter(later(log).d);
        expect(log.firstMessage).toHaveBeenCalledOnce();
      });

      it("the session's first note comes before the log holds the prompt: it never looks", async () => {
        const log = sessionLog();
        const { d } = later(log, "SessionStart");
        await runReporter(d);
        expect(log.firstMessage).not.toHaveBeenCalled();
      });

      it("a log with nothing in it yet is tried again on the next note", async () => {
        const log = { ...sessionLog(), firstMessage: vi.fn((): string | undefined => undefined) };
        await runReporter(later(log).d);
        await runReporter(later(log).d);
        expect(log.firstMessage).toHaveBeenCalledTimes(2);
        expect(log.seen.size).toBe(0);
      });

      it("a log that cannot be read never stops the note", async () => {
        const log = {
          ...sessionLog(),
          firstMessage: () => {
            throw new Error("EACCES");
          },
        };
        const { d, sendToRelay } = later(log);
        await runReporter(d);
        expect(sendToRelay).toHaveBeenCalledOnce();
        expect(sendToRelay.mock.calls[0]?.[0]).not.toHaveProperty("role");
      });
    });

    describe("a thread's title from its session log (show-real-thread-titles)", () => {
      const titleLog = (initial: string | undefined) => {
        let title = initial;
        const sent = new Map<string, string>();
        return {
          rename: (next: string) => void (title = next),
          sent,
          firstMessage: vi.fn((): string | undefined => undefined),
          isRead: () => true,
          markRead: () => undefined,
          title: vi.fn((): string | undefined => title),
          titleSent: (id: string) => sent.get(id),
          markTitle: (id: string, value: string) => void sent.set(id, value),
        };
      };
      const note = (
        log: NonNullable<ReporterDeps["sessionLog"]>,
        hookName = "PreToolUse",
        extra: object = {},
      ) =>
        cloud({
          hookName,
          readStdin: () =>
            Promise.resolve(JSON.stringify({ ...payloads[hookName as "PreToolUse"], ...extra })),
          sessionLog: log,
        });

      it("a thread with no title on its notes gets the name its log records", async () => {
        const { d, sendToRelay } = note(titleLog("Spec writer: Plan the export"));
        await runReporter(d);
        expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ sessionName: "Spec writer: Plan the export" });
      });

      it("a title the app passes with the note is used and the log is not read", async () => {
        const log = titleLog("From the log");
        const { d, sendToRelay } = note(log, "PreToolUse", { session_title: "From the app" });
        await runReporter(d);
        expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ sessionName: "From the app" });
        expect(log.title).not.toHaveBeenCalled();
      });

      it("once a name was sent the log is left alone, until the turn ends", async () => {
        const log = titleLog("First name");
        await runReporter(note(log).d);
        await runReporter(note(log).d);
        expect(log.title).toHaveBeenCalledTimes(1);
        log.rename("Second name");
        const stop = note(log, "Stop");
        await runReporter(stop.d);
        expect(stop.sendToRelay.mock.calls[0]?.[0]).toMatchObject({ sessionName: "Second name" });
      });

      it("a name that did not change at the end of a turn is not sent again", async () => {
        const log = titleLog("Same name");
        await runReporter(note(log).d);
        const stop = note(log, "Stop");
        await runReporter(stop.d);
        expect(stop.sendToRelay.mock.calls[0]?.[0]).not.toHaveProperty("sessionName");
      });

      it("a log with no name is looked at again on the next note", async () => {
        const log = titleLog(undefined);
        await runReporter(note(log).d);
        await runReporter(note(log).d);
        expect(log.title).toHaveBeenCalledTimes(2);
      });

      it("never looks before the log holds anything (first note, first prompt)", async () => {
        const log = titleLog("A name");
        await runReporter(note(log, "SessionStart").d);
        await runReporter(note(log, "UserPromptSubmit").d);
        expect(log.title).not.toHaveBeenCalled();
      });

      it("a log that cannot be read never stops the note", async () => {
        const log = {
          ...titleLog("x"),
          title: () => {
            throw new Error("EACCES");
          },
        };
        const { d, sendToRelay } = note(log);
        await runReporter(d);
        expect(sendToRelay).toHaveBeenCalledOnce();
        expect(sendToRelay.mock.calls[0]?.[0]).not.toHaveProperty("sessionName");
      });
    });

    it("says which reporter build made the note, as a number and nothing more", async () => {
      const { d, sendToRelay } = cloud({ reporterBuild: () => 7 });
      await runReporter(d);
      expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ reporterBuild: 7 });
    });

    it("leaves the build out when it is not known, and when reading it fails", async () => {
      for (const reporterBuild of [
        () => undefined,
        () => {
          throw new Error("no file");
        },
      ]) {
        const { d, sendToRelay } = cloud({ reporterBuild });
        await runReporter(d);
        expect(sendToRelay.mock.calls[0]?.[0]).not.toHaveProperty("reporterBuild");
      }
    });

    it("says which rules version this computer read, as a number and nothing more", async () => {
      const { d, sendToRelay } = cloud({ rulesRead: () => 10 });
      await runReporter(d);
      expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ rulesVersion: 10 });
    });

    it("leaves the rules version out when none was read, and when reading it fails", async () => {
      for (const rulesRead of [
        () => undefined,
        () => {
          throw new Error("no file");
        },
      ]) {
        const { d, sendToRelay } = cloud({ rulesRead });
        await runReporter(d);
        expect(sendToRelay.mock.calls[0]?.[0]).not.toHaveProperty("rulesVersion");
      }
    });

    it("says which environment it runs in and how it started (where a cloud request came from)", async () => {
      const env = { ...cloudEnv, OFFICE_ENVIRONMENT: "Default", CLAUDE_CODE_ENTRYPOINT: "remote_projects" };
      const { d, sendToRelay } = cloud({ env });
      await runReporter(d);
      expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({
        cloudEnv: "Default",
        startedFrom: "remote_projects",
      });
    });

    it("keeps a roster helper as itself", async () => {
      const payload = { ...payloads.PreToolUse, agent_type: "reviewer", agent_id: "ag_01EXAMPLE" };
      const { d, sendToRelay } = cloud({ readStdin: () => Promise.resolve(JSON.stringify(payload)) });
      await runReporter(d);
      expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ agentId: "reviewer" });
    });

    it("never sends a topic from the cloud", async () => {
      const prompt = JSON.stringify({ ...payloads.UserPromptSubmit, prompt: "Fix the sofa" });
      const { d, sendToRelay } = cloud({
        hookName: "UserPromptSubmit",
        readStdin: () => Promise.resolve(prompt),
        env: { ...cloudEnv, OFFICE_SHARE_TOPIC: "1" },
      });
      await runReporter(d);
      expect(JSON.stringify(sendToRelay.mock.calls[0]?.[0])).not.toContain("sofa");
    });

    it.each([
      ["no relay is set up", { CLAUDE_CODE_REMOTE: "true" }],
      [
        "the relay address is not https",
        { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "http://relay.example" },
      ],
      ["the relay address is not an address", { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "relay" }],
    ])("sends nothing when %s", async (_why, env) => {
      const { d, sendToRelay } = cloud({ env });
      await runReporter(d);
      expect(sendToRelay).not.toHaveBeenCalled();
      expect(d.send).not.toHaveBeenCalled();
    });

    it("Relay down: stays silent and never throws", async () => {
      const { d } = cloud({ sendToRelay: () => Promise.reject(new Error("offline")) });
      await expect(runReporter(d)).resolves.toBeUndefined();
    });
  });

  it("on your own computer: never sends a cloud environment or start code", async () => {
    const d = deps({ env: { OFFICE_ENVIRONMENT: "Default", CLAUDE_CODE_ENTRYPOINT: "cli" } });
    await runReporter(d);
    const note = d.send.mock.calls[0]?.[0] as Record<string, unknown>;
    expect([note.cloudEnv, note.startedFrom]).toEqual([undefined, undefined]);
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

describe("runReporter: the kind of work (one-teammate-per-thread)", () => {
  it("sends the kind the branch names, and nothing else about the branch", async () => {
    const d = deps({ readKind: () => "fix" });
    await runReporter(d);
    expect(d.send).toHaveBeenCalledWith(expect.objectContaining({ workKind: "fix" }), expect.anything());
    expect(d.send.mock.calls[0]?.[0]).not.toHaveProperty("branch");
  });

  it("sends no kind when none is read, or reading fails", async () => {
    const none = deps({ readKind: () => undefined });
    await runReporter(none);
    expect(none.send.mock.calls[0]?.[0]).not.toHaveProperty("workKind");

    const broken = deps({
      readKind: () => {
        throw new Error("no git");
      },
    });
    await runReporter(broken);
    expect(broken.send).toHaveBeenCalled();
    expect(broken.send.mock.calls[0]?.[0]).not.toHaveProperty("workKind");
  });
});

describe("runReporter: the feature (work-pipeline)", () => {
  it("sends the branch's topic as the feature, and nothing else about the branch", async () => {
    const d = deps({ readFeature: () => "show-questions" });
    await runReporter(d);
    expect(d.send).toHaveBeenCalledWith(
      expect.objectContaining({ feature: "show-questions" }),
      expect.anything(),
    );
    expect(JSON.stringify(d.send.mock.calls)).not.toContain("branch");
  });

  it("sends no feature when none is read, or reading fails", async () => {
    const none = deps({ readFeature: () => undefined });
    await runReporter(none);
    expect(none.send.mock.calls[0]?.[0]).not.toHaveProperty("feature");

    const broken = deps({
      readFeature: () => {
        throw new Error("no git");
      },
    });
    await runReporter(broken);
    expect(broken.send).toHaveBeenCalled();
    expect(broken.send.mock.calls[0]?.[0]).not.toHaveProperty("feature");
  });
});

describe("runReporter: the branch name (fix-thread-names-and-status)", () => {
  it("sends the branch name that was read", async () => {
    const d = deps({ readBranch: () => "claude/project-thread-0p5qwz" });
    await runReporter(d);
    expect(d.send).toHaveBeenCalledWith(
      expect.objectContaining({ branch: "claude/project-thread-0p5qwz" }),
      expect.anything(),
    );
  });

  it("sends no branch when none is read, or reading fails", async () => {
    const none = deps({ readBranch: () => undefined });
    await runReporter(none);
    expect(none.send.mock.calls[0]?.[0]).not.toHaveProperty("branch");

    const broken = deps({
      readBranch: () => {
        throw new Error("no git");
      },
    });
    await runReporter(broken);
    expect(broken.send).toHaveBeenCalled();
    expect(broken.send.mock.calls[0]?.[0]).not.toHaveProperty("branch");
  });
});

describe("runReporter: the pull request a session opened (show-me-opens-pr-or-thread)", () => {
  const OPENED = {
    session_id: "abc123",
    cwd: "/work/parks-and-recs",
    tool_name: "Bash",
    tool_input: { command: "gh pr create --fill" },
    tool_response: { stdout: "https://github.com/lcnunes09/parks-and-recs/pull/246\n" },
  };
  const opened = (overrides: Partial<ReporterDeps> = {}) =>
    deps({ hookName: "PostToolUse", readStdin: () => Promise.resolve(JSON.stringify(OPENED)), ...overrides });

  it("sends only owner/repo#number from your computer, and nothing else of the output", async () => {
    const d = opened();
    await runReporter(d);
    const note = d.send.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(note.pullRequest).toBe("lcnunes09/parks-and-recs#246");
    expect(JSON.stringify(note)).not.toContain("github.com");
    expect(JSON.stringify(note)).not.toContain("gh pr create");
  });

  it("sends it from a cloud session too", async () => {
    const sendToRelay = vi.fn((_note: object, _url: string) => Promise.resolve("sent" as const));
    const d = opened({
      env: { CLAUDE_CODE_REMOTE: "true", OFFICE_RELAY_URL: "https://relay.example.workers.dev" },
      sendToRelay,
    });
    await runReporter(d);
    expect(sendToRelay.mock.calls[0]?.[0]).toMatchObject({ pullRequest: "lcnunes09/parks-and-recs#246" });
  });

  it("sends no pull request for an ordinary tool note", async () => {
    const d = deps();
    await runReporter(d);
    expect(d.send.mock.calls[0]?.[0]).not.toHaveProperty("pullRequest");
  });
});
