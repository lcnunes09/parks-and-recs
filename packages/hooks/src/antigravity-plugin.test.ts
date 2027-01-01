import { describe, expect, it } from "vitest";
import {
  ANTIGRAVITY_PLUGIN_NAME,
  antigravityCommand,
  antigravityWindowsCommand,
  buildAntigravityPluginFiles,
  locateWindowsAntigravityPluginDir,
  translateAgentForAntigravity,
  translateTools,
} from "./antigravity-plugin.ts";

const BUILDER_MD = [
  "---",
  "name: builder",
  "description: Implements approved specs test first.",
  "tools: Read, Grep, Glob, Write, Edit, Bash",
  "model: claude-sonnet-5-5",
  "---",
  "",
  "You are the Builder.",
].join("\n");

describe("translateTools", () => {
  it("maps Claude tool names to unique native Antigravity tools", () => {
    expect(translateTools("Read, Grep, Glob, Write, Edit, Bash, WebSearch")).toEqual([
      "read_file",
      "write_file",
      "edit_file",
      "run_command",
      "manage_task",
      "search_web",
    ]);
  });

  it("uses the full default set when no tools list is given", () => {
    expect(translateTools(undefined)).toContain("read_file");
    expect(translateTools(undefined)).toContain("run_command");
  });
});

describe("translateAgentForAntigravity", () => {
  it("preserves name, description, and body, translates tools, and drops Claude model", () => {
    const out = translateAgentForAntigravity("builder.md", BUILDER_MD);
    expect(out).toContain("name: builder");
    expect(out).toContain('description: "Implements approved specs test first."');
    expect(out).toContain("subagent: true");
    expect(out).toContain("mainAgent: false");
    expect(out).toContain("tools: [read_file, write_file, edit_file, run_command, manage_task]");
    expect(out).not.toContain("claude-sonnet");
    expect(out).toContain("You are the Builder.");
  });
});

describe("buildAntigravityPluginFiles", () => {
  it("generates valid plugin.json, hooks.json, rules/AGENTS.md, and translated agents", () => {
    const files = buildAntigravityPluginFiles({
      version: "0.25.0",
      command: (hook) => antigravityCommand("/usr/bin/node", "/home/me/.parks-and-recs/current", hook),
      agents: new Map([["builder.md", BUILDER_MD]]),
    });
    const manifest = JSON.parse(files.get("plugin.json") ?? "{}") as Record<string, unknown>;
    expect(Object.keys(manifest).sort()).toEqual(["description", "displayName", "name", "version"]);
    expect(manifest.name).toBe(ANTIGRAVITY_PLUGIN_NAME);

    const hooks = JSON.parse(files.get("hooks.json") ?? "{}") as Record<string, Record<string, unknown[]>>;
    const block = hooks["parks-and-recs-reporter"] ?? {};
    expect(block.SessionStart).toHaveLength(1);
    expect(block.PreInvocation).toHaveLength(1);
    expect(block.Stop).toHaveLength(1);
    expect(block.PreToolUse?.[0]).toHaveProperty("matcher", "*");
    expect(block.PostToolUse?.[0]).toHaveProperty("matcher", "*");

    const rules = files.get("rules/AGENTS.md") ?? "";
    expect(rules.startsWith("---")).toBe(false);
    expect(rules).toContain("Role: <role>");
    expect(rules).toContain("invoke_subagent");
    expect(rules).toContain("short descriptive task label");
    expect(rules).toContain("docs/introduce-an-agent.md");
    expect(rules).toContain("office:introduce-agent");
    expect(rules).toContain("team/roster.yaml");
    expect(rules).toContain("never approve yourself");
    expect(files.get("agents/builder.md")).toContain("You are the Builder.");
  });
});

describe("Windows WSL helpers", () => {
  it("avoids unnecessary quotes in cmd.exe WSL commands and rejects unsafe distro names", () => {
    expect(
      antigravityWindowsCommand("Ubuntu", "/usr/bin/node", "/home/me/.parks-and-recs/current", "Stop"),
    ).toBe(
      "wsl.exe -d Ubuntu -e /usr/bin/node /home/me/.parks-and-recs/current/packages/hooks/src/antigravity-report.ts Stop parks-and-recs-reporter windows-app",
    );
    expect(
      antigravityWindowsCommand("Ubuntu", "/usr/bin/node", "/home/my user/.parks-and-recs/current", "Stop"),
    ).toBe(
      'wsl.exe -d Ubuntu -e /usr/bin/node "/home/my user/.parks-and-recs/current/packages/hooks/src/antigravity-report.ts" Stop parks-and-recs-reporter windows-app',
    );
    expect(() => antigravityWindowsCommand('Ubuntu" & calc', "/usr/bin/node", "/a", "Stop")).toThrow(
      /Ubuntu/,
    );
  });

  it("locates the Windows plugin folder only when running inside WSL", () => {
    expect(
      locateWindowsAntigravityPluginDir({ WSL_DISTRO_NAME: "Ubuntu" }, () => "C:\\Users\\owner\r\n"),
    ).toBe("/mnt/c/Users/owner/.gemini/config/plugins/parks-and-recs");
    expect(locateWindowsAntigravityPluginDir({}, () => "C:\\Users\\owner")).toBeUndefined();
  });
});
