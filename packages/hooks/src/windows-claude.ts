import { HOOK_NAMES } from "./hook-mapping.ts";
import { fromWindowsPath } from "./project-name.ts";
import { type ConnectTarget, quoted, REPORTER_TAG } from "./settings.ts";
import type { RunWindows } from "./windows-codex.ts";

/*
 * Claude in the Windows desktop app (connect-windows-claude-app). On Windows, `cmd /c` breaks when simple
 * arguments like `Ubuntu` are quoted (`wsl.exe -d "Ubuntu"` fails with `WSL_E_DISTRO_NOT_FOUND`), so we only
 * quote values outside `/^[A-Za-z0-9._/-]+$/`.
 */

/** Quote a Windows `cmd /c` argument only when needed (quoting simple names like `Ubuntu` breaks `wsl.exe -d`). */
const cmdArg = (value: string): string => (/^[A-Za-z0-9._/-]+$/.test(value) ? value : quoted(value));

/** The Windows Claude Desktop app's settings file: same hooks and reporter as Claude Code in Ubuntu. */
export const CLAUDE_WINDOWS_TARGET: ConnectTarget = {
  hookNames: HOOK_NAMES,
  script: "report.ts",
  fileName: "Windows Claude Desktop app settings file",
};

/**
 * The Windows command for one Claude hook: `wsl.exe` runs the Ubuntu script directly using safe `cmd /c`
 * quoting so simple arguments stay unquoted.
 */
export function claudeWindowsCommand(
  distro: string,
  nodePath: string,
  officeCurrent: string,
  script: string,
  hook: string,
  extraArgs: readonly string[] = [],
): string {
  if (!/^[\w.-]+$/.test(distro)) throw new Error(`The Ubuntu (WSL) name is not a plain name: ${distro}`);
  const scriptPath = cmdArg(`${officeCurrent}/packages/hooks/src/${script}`);
  const tail = extraArgs.map(cmdArg);
  return [
    "wsl.exe",
    "-d",
    cmdArg(distro),
    "-e",
    cmdArg(nodePath),
    scriptPath,
    cmdArg(hook),
    REPORTER_TAG,
    ...tail,
  ].join(" ");
}

/**
 * The Windows Claude Desktop app's settings file as Ubuntu sees it (`%USERPROFILE%\.claude\settings.json`).
 * Returns undefined outside WSL or when Windows cannot be asked.
 */
export function locateWindowsClaudeSettings(env: NodeJS.ProcessEnv, run: RunWindows): string | undefined {
  if (env.WSL_DISTRO_NAME === undefined) return undefined;
  const profile = run("cmd.exe", ["/c", "echo", "%USERPROFILE%"])?.trim();
  if (profile === undefined || profile === "" || profile === "%USERPROFILE%") return undefined;
  return `${fromWindowsPath(profile)}/.claude/settings.json`;
}
