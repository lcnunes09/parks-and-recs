import type { RunsIn } from "@parks-and-recs/core";
import { CODEX_HOOK_NAMES } from "./codex-mapping.ts";
import { fromWindowsPath } from "./project-name.ts";
import { type ConnectTarget, quoted, REPORTER_TAG } from "./settings.ts";

/*
 * Codex in the Windows desktop app (connect-codex-windows-app). The app runs its hooks on Windows, but the office
 * and its reporter live in Ubuntu (WSL). So its hooks file gets one command per moment that starts the same
 * reporter inside Ubuntu: one reporter, one allow-list, and the office stays on this computer only.
 */

/** The last word of a Windows app hook: tells the reporter the moment came from the desktop app. */
export const WINDOWS_APP_ARG = "windows-app";

/** The Windows app's hooks file: same moments and reporter as Codex in Ubuntu, its own name in messages. */
export const CODEX_WINDOWS_TARGET: ConnectTarget = {
  hookNames: CODEX_HOOK_NAMES,
  script: "codex-report.ts",
  fileName: "Windows Codex app's hooks file",
};

/** The Windows command for one moment: `wsl.exe` runs the Ubuntu reporter, which reads the moment from stdin. */
export function codexWindowsCommand(
  distro: string,
  nodePath: string,
  officeCurrent: string,
  hook: string,
): string {
  if (!/^[\w.-]+$/.test(distro)) throw new Error(`The Ubuntu (WSL) name is not a plain name: ${distro}`);
  const reporter = quoted(`${officeCurrent}/packages/hooks/src/codex-report.ts`);
  return `wsl.exe -d ${quoted(distro)} -e ${quoted(nodePath)} ${reporter} ${hook} ${REPORTER_TAG} ${WINDOWS_APP_ARG}`;
}

/** Where a Codex moment ran: the Windows desktop app, or Codex in the terminal next to the office. */
export function codexRunsIn(argv: readonly string[]): RunsIn {
  return argv.includes(WINDOWS_APP_ARG) ? "desktop" : "terminal";
}

/** Runs a Windows program from Ubuntu and returns what it printed, or undefined when it can't. */
export type RunWindows = (command: string, args: readonly string[]) => string | undefined;

/** What `cmd.exe /c echo %NAME%` printed, or undefined when Windows does not set it. */
function windowsVariable(run: RunWindows, name: string): string | undefined {
  const value = run("cmd.exe", ["/c", "echo", `%${name}%`])?.trim();
  return value === undefined || value === "" || value === `%${name}%` ? undefined : value;
}

/**
 * The Windows app's Codex hooks file, as a path Ubuntu can open: `%CODEX_HOME%\hooks.json` when Windows sets it,
 * else `%USERPROFILE%\.codex\hooks.json`. Undefined outside Ubuntu on Windows (a Mac or plain Linux has no Windows
 * app), and when Windows can't be asked.
 */
export function locateWindowsCodexHooks(env: NodeJS.ProcessEnv, run: RunWindows): string | undefined {
  if (env.WSL_DISTRO_NAME === undefined) return undefined;
  const codexHome = windowsVariable(run, "CODEX_HOME");
  if (codexHome !== undefined) return `${fromWindowsPath(codexHome)}/hooks.json`;
  const profile = windowsVariable(run, "USERPROFILE");
  return profile === undefined ? undefined : `${fromWindowsPath(profile)}/.codex/hooks.json`;
}
