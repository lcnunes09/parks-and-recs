import { describe, expect, it } from "vitest";
import { HOOK_NAMES } from "./hook-mapping.ts";
import { planConnect, planDisconnect, reporterCommand, REPORTER_TAG } from "./settings.ts";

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
