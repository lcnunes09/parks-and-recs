import { describe, expect, it } from "vitest";
import { planConnect, planDisconnect, REPORTER_TAG } from "./settings.ts";
import {
  CODEX_WINDOWS_TARGET,
  codexRunsIn,
  codexWindowsCommand,
  locateWindowsCodexHooks,
  WINDOWS_APP_ARG,
} from "./windows-codex.ts";

const NODE = "/home/owner/.nvm/versions/node/v22.12.0/bin/node";
const CURRENT = "/home/owner/.parks-and-recs/current";

describe("codexWindowsCommand (spec: Codex in the Windows app connects too)", () => {
  it("hands the moment to the same reporter in Ubuntu, quoted, tagged as ours and marked as the Windows app", () => {
    expect(codexWindowsCommand("Ubuntu", NODE, CURRENT, "Stop")).toBe(
      `wsl.exe -d "Ubuntu" -e "${NODE}" "${CURRENT}/packages/hooks/src/codex-report.ts" Stop ${REPORTER_TAG} ${WINDOWS_APP_ARG}`,
    );
  });

  it("refuses an Ubuntu name that is not a plain name, rather than write it into a command", () => {
    expect(() => codexWindowsCommand('Ubuntu" & calc', NODE, CURRENT, "Stop")).toThrow(/Ubuntu/);
  });
});

describe("the Windows app's Codex hooks file", () => {
  const command = (hook: string) => codexWindowsCommand("Ubuntu", NODE, CURRENT, hook);
  const OWN =
    '{\n  "hooks": {\n    "Stop": [{ "hooks": [{ "type": "command", "command": "notify.cmd" }] }]\n  }\n}\n';

  it("Connecting finds the Windows app: adds one background hook per Codex moment, after the owner's own", () => {
    const plan = planConnect(OWN, command, undefined, undefined, CODEX_WINDOWS_TARGET);
    expect(plan.added).toHaveLength(9);
    expect(plan.newText).toContain("notify.cmd");
    expect(plan.newText).toContain("wsl.exe");
  });

  it("Disconnecting restores the Windows file exactly", () => {
    const connected = planConnect(OWN, command, undefined, undefined, CODEX_WINDOWS_TARGET).newText;
    expect(planDisconnect(connected, OWN, command, undefined, undefined, CODEX_WINDOWS_TARGET)).toBe(OWN);
  });

  it("names the Windows app in its error, rather than overwrite a file it can't read", () => {
    expect(() => planConnect("{ nope", command, undefined, undefined, CODEX_WINDOWS_TARGET)).toThrow(
      /Windows/,
    );
  });
});

describe("codexRunsIn", () => {
  it("says the desktop app for the Windows app's hooks, and the terminal otherwise", () => {
    expect(codexRunsIn(["node", "codex-report.ts", "Stop", REPORTER_TAG, WINDOWS_APP_ARG])).toBe("desktop");
    expect(codexRunsIn(["node", "codex-report.ts", "Stop", REPORTER_TAG])).toBe("terminal");
  });
});

describe("locateWindowsCodexHooks", () => {
  const windows = (answers: Record<string, string>) => (command: string, args: readonly string[]) =>
    answers[[command, ...args].join(" ")];

  it("finds the hooks file in the Windows user's folder, as Ubuntu sees it", () => {
    const run = windows({
      "cmd.exe /c echo %CODEX_HOME%": "%CODEX_HOME%\r\n",
      "cmd.exe /c echo %USERPROFILE%": "C:\\Users\\owner\r\n",
    });
    expect(locateWindowsCodexHooks({ WSL_DISTRO_NAME: "Ubuntu" }, run)).toBe(
      "/mnt/c/Users/owner/.codex/hooks.json",
    );
  });

  it("uses CODEX_HOME when Windows sets it", () => {
    const run = windows({ "cmd.exe /c echo %CODEX_HOME%": "D:\\codex\r\n" });
    expect(locateWindowsCodexHooks({ WSL_DISTRO_NAME: "Ubuntu" }, run)).toBe("/mnt/d/codex/hooks.json");
  });

  it("Not on Windows: finds nothing on a Mac or plain Linux, and never asks Windows", () => {
    let asked = false;
    const run = () => {
      asked = true;
      return undefined;
    };
    expect(locateWindowsCodexHooks({}, run)).toBeUndefined();
    expect(asked).toBe(false);
  });

  it("finds nothing when Windows can't be asked", () => {
    expect(locateWindowsCodexHooks({ WSL_DISTRO_NAME: "Ubuntu" }, () => undefined)).toBeUndefined();
  });
});
