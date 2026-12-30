import { describe, expect, it } from "vitest";
import { planConnect, planDisconnect, REPORTER_TAG } from "./settings.ts";
import {
  CLAUDE_WINDOWS_TARGET,
  claudeWindowsCommand,
  locateWindowsClaudeSettings,
} from "./windows-claude.ts";

const NODE = "/usr/bin/node";
const CURRENT = "/home/owner/.parks-and-recs/current";

describe("claudeWindowsCommand", () => {
  it("calls wsl.exe without quoting simple arguments so cmd /c keeps them intact", () => {
    expect(claudeWindowsCommand("Ubuntu", NODE, CURRENT, "report.ts", "Stop")).toBe(
      `wsl.exe -d Ubuntu -e ${NODE} ${CURRENT}/packages/hooks/src/report.ts Stop ${REPORTER_TAG}`,
    );
  });

  it("quotes arguments containing spaces or special characters", () => {
    const spaced = "/home/jane doe/.parks-and-recs/current";
    expect(claudeWindowsCommand("Ubuntu-24.04", NODE, spaced, "report.ts", "PreToolUse")).toBe(
      `wsl.exe -d Ubuntu-24.04 -e ${NODE} "${spaced}/packages/hooks/src/report.ts" PreToolUse ${REPORTER_TAG}`,
    );
  });

  it("appends extraArgs using the same safe quoting rule", () => {
    expect(
      claudeWindowsCommand("Ubuntu", NODE, CURRENT, "report.ts", "Stop", ["windows-app", "two words"]),
    ).toBe(
      `wsl.exe -d Ubuntu -e ${NODE} ${CURRENT}/packages/hooks/src/report.ts Stop ${REPORTER_TAG} windows-app "two words"`,
    );
  });

  it("rejects an unsafe WSL distro name", () => {
    expect(() => claudeWindowsCommand('Ubuntu" & calc', NODE, CURRENT, "report.ts", "Stop")).toThrow(
      /Ubuntu/,
    );
  });
});

describe("Windows Claude Desktop settings plan", () => {
  const command = (hook: string) => claudeWindowsCommand("Ubuntu", NODE, CURRENT, "report.ts", hook);
  const answer = claudeWindowsCommand("Ubuntu", NODE, CURRENT, "answer.ts", "PermissionRequest");
  const gate = claudeWindowsCommand("Ubuntu", NODE, CURRENT, "model-gate-cli.ts", "PreToolUse");
  const OWN =
    '{\n  "hooks": {\n    "Stop": [{ "hooks": [{ "type": "command", "command": "notify.cmd" }] }]\n  }\n}\n';

  it("adds reporter and model gate hooks (plus answer when enabled) after the owner's own", () => {
    const plan = planConnect(OWN, command, answer, gate, CLAUDE_WINDOWS_TARGET);
    expect(plan.added).toHaveLength(12);
    expect(plan.newText).toContain("notify.cmd");
    expect(plan.newText).toContain("wsl.exe -d Ubuntu -e /usr/bin/node");
  });

  it("is idempotent when re-run with unquoted script paths", () => {
    const connected = planConnect(OWN, command, answer, gate, CLAUDE_WINDOWS_TARGET).newText;
    const second = planConnect(connected, command, answer, gate, CLAUDE_WINDOWS_TARGET);
    expect(second.added).toHaveLength(0);
    expect(second.newText).toBe(connected);
  });

  it("restores the original Windows settings file byte for byte on disconnect", () => {
    const connected = planConnect(OWN, command, answer, gate, CLAUDE_WINDOWS_TARGET).newText;
    expect(planDisconnect(connected, OWN, command, answer, gate, CLAUDE_WINDOWS_TARGET)).toBe(OWN);
  });

  it("removes only our hooks when the owner edited settings after connecting", () => {
    const connected = planConnect(OWN, command, answer, gate, CLAUDE_WINDOWS_TARGET).newText;
    const edited = JSON.parse(connected) as Record<string, unknown>;
    edited.theme = "dark";
    const result = planDisconnect(
      `${JSON.stringify(edited, null, 2)}\n`,
      OWN,
      command,
      answer,
      gate,
      CLAUDE_WINDOWS_TARGET,
    );
    expect(result).toContain("notify.cmd");
    expect(result).toContain('"theme": "dark"');
    expect(result).not.toContain(REPORTER_TAG);
  });

  it("names the Windows Claude Desktop app when settings JSON is invalid", () => {
    expect(() => planConnect("{ nope", command, undefined, gate, CLAUDE_WINDOWS_TARGET)).toThrow(/Windows/);
  });
});

describe("locateWindowsClaudeSettings", () => {
  const windows = (answers: Record<string, string>) => (command: string, args: readonly string[]) =>
    answers[[command, ...args].join(" ")];

  it("returns the Windows user's .claude/settings.json path as Ubuntu sees it", () => {
    const run = windows({
      "cmd.exe /c echo %USERPROFILE%": "C:\\Users\\owner\r\n",
    });
    expect(locateWindowsClaudeSettings({ WSL_DISTRO_NAME: "Ubuntu" }, run)).toBe(
      "/mnt/c/Users/owner/.claude/settings.json",
    );
  });

  it("returns undefined outside WSL without calling Windows", () => {
    let asked = false;
    const run = () => {
      asked = true;
      return undefined;
    };
    expect(locateWindowsClaudeSettings({}, run)).toBeUndefined();
    expect(asked).toBe(false);
  });

  it("returns undefined when cmd.exe is unavailable or leaves %USERPROFILE% unexpanded", () => {
    expect(locateWindowsClaudeSettings({ WSL_DISTRO_NAME: "Ubuntu" }, () => undefined)).toBeUndefined();
    expect(
      locateWindowsClaudeSettings(
        { WSL_DISTRO_NAME: "Ubuntu" },
        windows({ "cmd.exe /c echo %USERPROFILE%": "%USERPROFILE%\r\n" }),
      ),
    ).toBeUndefined();
  });
});
