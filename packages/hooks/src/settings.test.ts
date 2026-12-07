import { readFileSync } from "node:fs";
import { TEAM_DEFAULT_MODEL } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { CODEX_HOOK_NAMES } from "./codex-mapping.ts";
import { HOOK_NAMES } from "./hook-mapping.ts";
import {
  CODEX_TARGET,
  codexReporterCommand,
  TEAM_MODEL,
  GATE_MATCHER,
  gateCommand,
  ANSWER_TIMEOUT_SECONDS,
  answerCommand,
  CLOUD_TAG,
  OUTSIDE_TAG,
  outsideSettings,
  reportsItself,
  projectSettings,
  planConnect,
  planDisconnect,
  reporterCommand,
  REPORTER_TAG,
} from "./settings.ts";

const command = (hook: string) =>
  reporterCommand("/usr/local/bin/node", "/Users/owner/.parks-and-recs/current", hook);

const OWNERS_SETTINGS = `{
    "model": "opus",
    "hooks": {
        "PreToolUse": [
            { "matcher": "Bash", "hooks": [{ "type": "command", "command": "~/bin/my-guard.sh" }] }
        ]
    }
}
`;

describe("reporterCommand", () => {
  it("runs the reporter with node, quoted, and carries the tag that marks it as ours", () => {
    expect(command("PreToolUse")).toBe(
      `"/usr/local/bin/node" "/Users/owner/.parks-and-recs/current/packages/hooks/src/report.ts" PreToolUse ${REPORTER_TAG}`,
    );
  });

  it("refuses a path with a quote, which could break out of the command", () => {
    expect(() => reporterCommand('/tmp/a"b', "/x", "Stop")).toThrow(/quote/);
  });
});

describe("planConnect", () => {
  it("adds one background hook per reported moment and keeps the owner's own hooks", () => {
    const plan = planConnect(OWNERS_SETTINGS, command);
    const after = JSON.parse(plan.newText) as { model: string; hooks: Record<string, unknown[]> };

    expect(after.model).toBe("opus");
    expect(Object.keys(after.hooks).sort()).toEqual([...HOOK_NAMES].sort());
    expect(after.hooks.PreToolUse).toHaveLength(2);
    expect(after.hooks.PreToolUse?.[0]).toEqual({
      matcher: "Bash",
      hooks: [{ type: "command", command: "~/bin/my-guard.sh" }],
    });
    expect(after.hooks.PreToolUse?.[1]).toEqual({
      hooks: [{ type: "command", command: command("PreToolUse"), async: true, timeout: 5 }],
    });
  });

  it("lists exactly what it will add, for the owner to read before saying yes", () => {
    const plan = planConnect(OWNERS_SETTINGS, command);
    expect(plan.added).toHaveLength(HOOK_NAMES.length);
    expect(plan.added[0]).toEqual({ hook: "SessionStart", command: command("SessionStart") });
  });

  it("does nothing the second time (safe to run twice)", () => {
    const once = planConnect(OWNERS_SETTINGS, command).newText;
    const twice = planConnect(once, command);

    expect(twice.newText).toBe(once);
    expect(twice.added).toEqual([]);
  });

  it("starts from empty settings when the file does not exist", () => {
    const plan = planConnect(undefined, command);
    expect(Object.keys((JSON.parse(plan.newText) as { hooks: object }).hooks)).toHaveLength(
      HOOK_NAMES.length,
    );
  });

  it("refuses settings it cannot read, rather than overwrite them", () => {
    expect(() => planConnect("{ not json", command)).toThrow(/not valid JSON/);
    expect(() => planConnect("[]", command)).toThrow(/not a JSON object/);
  });
});

describe("planDisconnect", () => {
  it("restores the settings byte for byte when nothing else changed since connecting", () => {
    const connected = planConnect(OWNERS_SETTINGS, command).newText;
    expect(planDisconnect(connected, OWNERS_SETTINGS, command)).toBe(OWNERS_SETTINGS);
  });

  it("removes only our hooks when the owner changed something else since connecting", () => {
    const connected = JSON.parse(planConnect(OWNERS_SETTINGS, command).newText) as Record<string, unknown>;
    const edited = JSON.stringify({ ...connected, theme: "dark" }, null, 2);

    const after = JSON.parse(planDisconnect(edited, OWNERS_SETTINGS, command)) as Record<string, unknown>;

    expect(after).toEqual({ ...(JSON.parse(OWNERS_SETTINGS) as object), theme: "dark" });
  });

  it("removes our hooks even without a backup", () => {
    const connected = planConnect(OWNERS_SETTINGS, command).newText;
    expect(JSON.parse(planDisconnect(connected, undefined, command))).toEqual(JSON.parse(OWNERS_SETTINGS));
  });

  it("removes the hooks section entirely if only our hooks were in it", () => {
    const connected = planConnect('{ "model": "opus" }\n', command).newText;
    expect(JSON.parse(planDisconnect(connected, undefined, command))).toEqual({ model: "opus" });
  });
});

describe("the waiting hook (answer from the office)", () => {
  const answer = answerCommand("/usr/local/bin/node", "/Users/owner/.parks-and-recs/current");

  it("is added to PermissionRequest only when asked, waits (not async) and has ten minutes and a bit", () => {
    expect(answer).toBe(
      `"/usr/local/bin/node" "/Users/owner/.parks-and-recs/current/packages/hooks/src/answer.ts" PermissionRequest ${REPORTER_TAG}`,
    );
    const without = JSON.parse(planConnect(OWNERS_SETTINGS, command).newText) as {
      hooks: Record<string, unknown[]>;
    };
    expect(without.hooks.PermissionRequest).toHaveLength(1);

    const plan = planConnect(OWNERS_SETTINGS, command, answer);
    const after = JSON.parse(plan.newText) as { hooks: Record<string, unknown[]> };
    expect(after.hooks.PermissionRequest).toEqual([
      { hooks: [{ type: "command", command: command("PermissionRequest"), async: true, timeout: 5 }] },
      { hooks: [{ type: "command", command: answer, timeout: ANSWER_TIMEOUT_SECONDS }] },
    ]);
    expect(plan.added.at(-1)).toEqual({ hook: "PermissionRequest", command: answer });
  });

  it("can be added later to an office that is already connected, once", () => {
    const connected = planConnect(OWNERS_SETTINGS, command).newText;
    const later = planConnect(connected, command, answer);
    expect(later.added).toEqual([{ hook: "PermissionRequest", command: answer }]);
    expect(planConnect(later.newText, command, answer).added).toEqual([]);
  });

  it("goes away with the rest on disconnect, restoring the backup byte for byte", () => {
    const connected = planConnect(OWNERS_SETTINGS, command, answer).newText;
    expect(planDisconnect(connected, OWNERS_SETTINGS, command, answer)).toBe(OWNERS_SETTINGS);
    const kept = JSON.parse(planDisconnect(connected, undefined, command)) as {
      hooks: Record<string, unknown[]>;
    };
    expect(kept.hooks.PermissionRequest).toBeUndefined();
  });
});

/** The first handler of a moment's first group, looked up by name. */
function firstHandler<T>(hooks: Record<string, { hooks: T[] }[]>, name: string): T | undefined {
  return new Map(Object.entries(hooks)).get(name)?.[0]?.hooks[0];
}

describe("projectSettings (the hooks committed for cloud sessions)", () => {
  const settings = JSON.parse(projectSettings()) as {
    hooks: Record<string, { hooks: { type: string; command: string; async?: boolean; timeout: number }[] }[]>;
  };

  it("runs the reporter in the background on every reported moment, from this repository's own copy", () => {
    expect(Object.keys(settings.hooks)).toEqual(HOOK_NAMES);
    expect(settings.hooks.PreToolUse?.[0]).toEqual({
      hooks: [
        {
          type: "command",
          command: `node "$CLAUDE_PROJECT_DIR/packages/hooks/src/report.ts" PreToolUse ${CLOUD_TAG}`,
          async: true,
          timeout: 5,
        },
      ],
    });
  });

  it("sends the end of a turn and the end of a session before the session moves on (cloud-status-in-real-time)", () => {
    for (const hook of ["Stop", "SessionEnd"]) {
      expect(firstHandler(settings.hooks, hook)).not.toHaveProperty("async");
      expect(firstHandler(settings.hooks, hook)?.timeout).toBe(5);
    }
    for (const hook of HOOK_NAMES.filter((name) => name !== "Stop" && name !== "SessionEnd")) {
      expect(firstHandler(settings.hooks, hook)?.async).toBe(true);
    }
  });

  it("carries its own tag, so disconnecting your computer's reporter never touches it", () => {
    expect(CLOUD_TAG).not.toBe(REPORTER_TAG);
    expect(projectSettings()).not.toContain(REPORTER_TAG);
  });

  it("starts sessions in this repository on the team's model, Sonnet 5.5 (spec: Every agent has a model)", () => {
    expect(TEAM_MODEL).toBe(TEAM_DEFAULT_MODEL);
    expect((JSON.parse(projectSettings()) as { model?: string }).model).toBe("claude-sonnet-5-5");
  });

  it("asks before a helper starts on a bigger model (spec: Ask before a bigger model)", () => {
    const settings = JSON.parse(projectSettings()) as { hooks: Record<string, unknown[]> };
    expect(settings.hooks.PreToolUse?.[1]).toEqual({
      matcher: GATE_MATCHER,
      hooks: [
        {
          type: "command",
          command: `node "$CLAUDE_PROJECT_DIR/packages/hooks/src/model-gate-cli.ts" PreToolUse ${CLOUD_TAG}`,
          timeout: 610,
        },
      ],
    });
  });

  it("is exactly what is committed in .claude/settings.json", () => {
    const committed = readFileSync(new URL("../../../.claude/settings.json", import.meta.url), "utf8");
    expect(committed).toBe(projectSettings());
  });
});

describe("outsideSettings (the hooks for sessions that open above the repository)", () => {
  const repo = "/home/user/parks-and-recs";
  type Settings = {
    hooks: Record<string, { hooks: { command: string; async?: boolean }[] }[]>;
    model?: string;
  };

  it("runs this repository's reporter by its full path, with the outside tag, on every reported moment", () => {
    const settings = JSON.parse(outsideSettings(undefined, repo)) as Settings;
    expect(Object.keys(settings.hooks)).toEqual(HOOK_NAMES);
    expect(settings.hooks.Stop).toEqual([
      {
        hooks: [
          {
            type: "command",
            command: `node "/home/user/parks-and-recs/packages/hooks/src/report.ts" Stop ${OUTSIDE_TAG}`,
            timeout: 5,
          },
        ],
      },
    ]);
  });

  it("sends the end of a turn and the end of a session before the session moves on (cloud-status-in-real-time)", () => {
    const settings = JSON.parse(outsideSettings(undefined, repo)) as Settings;
    for (const hook of ["Stop", "SessionEnd"]) {
      expect(firstHandler(settings.hooks, hook)).not.toHaveProperty("async");
    }
    // every other moment stays a background send, so tool calls are never slowed
    for (const hook of HOOK_NAMES.filter((name) => name !== "Stop" && name !== "SessionEnd")) {
      expect(firstHandler(settings.hooks, hook)?.async).toBe(true);
    }
  });

  it("starts project threads on the team's model, even if the file named another", () => {
    const settings = JSON.parse(outsideSettings('{ "model": "opus" }', repo)) as Settings;
    expect(settings.model).toBe(TEAM_DEFAULT_MODEL);
  });

  it("adds the model gate for helpers, once, even when run again", () => {
    const once = outsideSettings(undefined, repo);
    const settings = JSON.parse(outsideSettings(once, repo)) as {
      hooks: Record<string, { matcher?: string; hooks: { command: string }[] }[]>;
    };
    const gates = (settings.hooks.PreToolUse ?? []).filter((group) => group.matcher === GATE_MATCHER);
    expect(gates).toEqual([
      {
        matcher: GATE_MATCHER,
        hooks: [
          {
            type: "command",
            command: `node "/home/user/parks-and-recs/packages/hooks/src/model-gate-cli.ts" PreToolUse ${OUTSIDE_TAG}`,
            timeout: 610,
          },
        ],
      },
    ]);
  });

  it("keeps settings and hooks that were already there", () => {
    const existing = JSON.stringify({
      theme: "dark",
      hooks: { Stop: [{ hooks: [{ type: "command", command: "echo hi" }] }] },
    });
    const settings = JSON.parse(outsideSettings(existing, repo)) as Settings & { theme?: string };
    expect(settings.theme).toBe("dark");
    expect(settings.hooks.Stop?.map((group) => group.hooks[0]?.command)).toEqual([
      "echo hi",
      `node "/home/user/parks-and-recs/packages/hooks/src/report.ts" Stop ${OUTSIDE_TAG}`,
    ]);
  });

  it("gives the same file when it runs again", () => {
    const once = outsideSettings(undefined, repo);
    expect(outsideSettings(once, repo)).toBe(once);
  });

  it("refuses a repository path with a quote or special character", () => {
    expect(() => outsideSettings(undefined, '/home/user/a"b')).toThrow();
    expect(() => outsideSettings(undefined, "/home/$USER/x")).toThrow();
  });

  it("uses a tag that neither the committed hooks' check nor your computer's disconnect can mistake for theirs", () => {
    expect(OUTSIDE_TAG).not.toContain(CLOUD_TAG);
    expect(OUTSIDE_TAG).not.toContain(REPORTER_TAG);
  });
});

describe("reportsItself (does a project's own settings already report to the relay?)", () => {
  it("is true for this repository's committed settings", () => {
    expect(reportsItself(projectSettings())).toBe(true);
  });

  it("is false for the outside settings, other hooks, broken or missing files", () => {
    expect(reportsItself(outsideSettings(undefined, "/home/user/parks-and-recs"))).toBe(false);
    expect(reportsItself('{"hooks":{"Stop":[{"hooks":[{"command":"echo parks"}]}]}}')).toBe(false);
    expect(reportsItself("not json")).toBe(false);
    expect(reportsItself(undefined)).toBe(false);
  });
});

describe("Codex connects the same way (add-codex-agent)", () => {
  const codexCommand = (hook: string) =>
    codexReporterCommand("/usr/bin/node", "/home/owner/.parks-and-recs/current", hook);
  const OWNERS_CODEX_HOOKS = `{
  "description": "My own hooks",
  "hooks": {
    "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "~/bin/guard.sh" }] }]
  }
}
`;

  it("runs the Codex reporter with node, quoted, with the tag that marks it as ours", () => {
    expect(codexCommand("Stop")).toBe(
      `"/usr/bin/node" "/home/owner/.parks-and-recs/current/packages/hooks/src/codex-report.ts" Stop ${REPORTER_TAG}`,
    );
  });

  it("Connecting Codex shows the change: one background hook per Codex moment, after the owner's own", () => {
    const plan = planConnect(OWNERS_CODEX_HOOKS, codexCommand, undefined, undefined, CODEX_TARGET);
    const hooks = (JSON.parse(plan.newText) as { hooks: Record<string, unknown[]> }).hooks;

    expect(plan.added.map((entry) => entry.hook)).toEqual(CODEX_HOOK_NAMES);
    expect(Object.keys(hooks).sort()).toEqual([...CODEX_HOOK_NAMES].sort());
    expect(hooks.PreToolUse).toHaveLength(2);
    expect(JSON.stringify(hooks.PreToolUse?.[0])).toContain("~/bin/guard.sh");
    expect(plan.newText).toContain('"description": "My own hooks"');
    expect(plan.newText).not.toContain("Notification");
  });

  it("does nothing the second time", () => {
    const once = planConnect(OWNERS_CODEX_HOOKS, codexCommand, undefined, undefined, CODEX_TARGET).newText;
    expect(planConnect(once, codexCommand, undefined, undefined, CODEX_TARGET)).toEqual({
      newText: once,
      added: [],
    });
  });

  it("Disconnecting Codex restores its hooks byte for byte", () => {
    const connected = planConnect(
      OWNERS_CODEX_HOOKS,
      codexCommand,
      undefined,
      undefined,
      CODEX_TARGET,
    ).newText;
    expect(
      planDisconnect(connected, OWNERS_CODEX_HOOKS, codexCommand, undefined, undefined, CODEX_TARGET),
    ).toBe(OWNERS_CODEX_HOOKS);
  });

  it("removes only ours when the owner changed something since connecting", () => {
    const connected = planConnect(
      OWNERS_CODEX_HOOKS,
      codexCommand,
      undefined,
      undefined,
      CODEX_TARGET,
    ).newText;
    const changed = connected.replace('"My own hooks"', '"My hooks, edited"');
    const after = planDisconnect(
      changed,
      OWNERS_CODEX_HOOKS,
      codexCommand,
      undefined,
      undefined,
      CODEX_TARGET,
    );
    expect(after).not.toContain(REPORTER_TAG);
    expect(after).toContain("~/bin/guard.sh");
    expect(after).toContain("My hooks, edited");
  });

  it("refuses a Codex hooks file it cannot read, naming Codex, rather than overwrite it", () => {
    expect(() => planConnect("{ not json", codexCommand, undefined, undefined, CODEX_TARGET)).toThrow(
      /Codex/,
    );
  });

  it("is independent of Claude Code: the Claude Code plan never adds the Codex reporter", () => {
    expect(planConnect(undefined, command).newText).not.toContain("codex-report.ts");
  });
});

describe("the model gate on your computer", () => {
  const gate = gateCommand("/usr/bin/node", "/home/owner/.parks-and-recs/current");

  it("runs the gate script with your office's tag", () => {
    expect(gate).toBe(
      `"/usr/bin/node" "/home/owner/.parks-and-recs/current/packages/hooks/src/model-gate-cli.ts" PreToolUse ${REPORTER_TAG}`,
    );
  });

  it("is added once for helpers, and taken out again on disconnect", () => {
    const plan = planConnect(undefined, command, undefined, gate);
    const settings = JSON.parse(plan.newText) as { hooks: Record<string, { matcher?: string }[]> };
    expect(settings.hooks.PreToolUse?.filter((group) => group.matcher === GATE_MATCHER)).toHaveLength(1);
    expect(plan.added).toContainEqual({ hook: "PreToolUse", command: gate });
    expect(planConnect(plan.newText, command, undefined, gate).added).toEqual([]);
    expect(planDisconnect(plan.newText, undefined, command, undefined, gate)).toBe("{}\n");
  });
});
