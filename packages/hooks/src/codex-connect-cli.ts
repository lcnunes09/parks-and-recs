import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ask, readIfThere as read, writeAtomically, writeBackup } from "./cli-io.ts";
import {
  CODEX_TARGET,
  codexReporterCommand,
  type ConnectTarget,
  planConnect,
  planDisconnect,
} from "./settings.ts";
import { CODEX_WINDOWS_TARGET, codexWindowsCommand, locateWindowsCodexHooks } from "./windows-codex.ts";

/*
 * `npm run office:connect-codex` / `office:disconnect-codex` (add-codex-agent, connect-codex-windows-app): adds the
 * office's reporter to Codex's user hooks file, $CODEX_HOME/hooks.json (~/.codex/hooks.json by default), and, in
 * Ubuntu on Windows, to the Windows desktop app's hooks file too. Each file the same way connect-cli.ts does for
 * Claude Code: show the plan, ask, back up, write atomically. Codex then asks you to trust the new hooks.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the owner's own Codex hooks files and office folder, never outside input. */

const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const officeCurrent = join(officeHome, "current");

/** One Codex hooks file the office can connect: where it is, which kind, and the command for each moment. */
interface Place {
  readonly label: string;
  readonly hooksPath: string;
  readonly target: ConnectTarget;
  readonly command: (hook: string) => string;
  readonly trust: string;
}

/** Asks Windows from Ubuntu; anything that fails (no Windows, a slow Windows) means "don't know". */
function runWindows(command: string, args: readonly string[]): string | undefined {
  try {
    return execFileSync(command, args, {
      encoding: "utf8",
      timeout: 5000,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return undefined;
  }
}

function places(): Place[] {
  const here: Place = {
    label: "Codex",
    hooksPath: join(process.env.CODEX_HOME ?? join(homedir(), ".codex"), "hooks.json"),
    target: CODEX_TARGET,
    command: (hook) => codexReporterCommand(process.execPath, officeCurrent, hook),
    trust: "start Codex, type /hooks and trust the parks-and-recs-reporter hooks",
  };
  const windowsHooks = locateWindowsCodexHooks(process.env, runWindows);
  const distro = process.env.WSL_DISTRO_NAME;
  if (windowsHooks === undefined || distro === undefined) return [here];
  return [
    here,
    {
      label: "the Codex in the Windows desktop app",
      hooksPath: windowsHooks,
      target: CODEX_WINDOWS_TARGET,
      command: (hook) => codexWindowsCommand(distro, process.execPath, officeCurrent, hook),
      trust:
        "in the Windows app, open Review hooks (or Settings > Hooks) and trust the parks-and-recs-reporter hooks",
    },
  ];
}

const backupOf = (place: Place): string => `${place.hooksPath}.parks-and-recs-backup`;

async function connectOne(place: Place): Promise<void> {
  const original = read(place.hooksPath);
  const plan = planConnect(original, place.command, undefined, undefined, place.target);
  if (plan.added.length === 0) {
    console.log(`${place.label} is already connected to the office. Nothing to change.\n`);
    return;
  }
  console.log(
    `For ${place.label}, this adds ${String(plan.added.length)} background hooks to ${place.hooksPath}:\n`,
  );
  for (const { hook, command: line } of plan.added) console.log(`  ${hook}: ${line}`);
  console.log(
    "\nThey send only: the moment, the tool's name, the model, the project folder's name and the session id.",
  );
  console.log("Never your prompts, Codex's replies, code, commands, file paths or keys.");
  console.log(`Your current hooks are backed up to ${backupOf(place)} first.\n`);
  if (!(await ask(`Connect ${place.label}? [y/N] `))) {
    console.log("Nothing was changed.\n");
    return;
  }
  writeBackup(backupOf(place), original);
  writeAtomically(place.hooksPath, plan.newText);
  console.log(`Connected. Codex runs new hooks only once you trust them: ${place.trust}.\n`);
}

async function connect(): Promise<number> {
  if (!existsSync(join(officeCurrent, "packages", "hooks", "src", "codex-report.ts"))) {
    console.log(
      "The office is not installed yet, or is too old. Run `npm run office:update` first, then try again.",
    );
    return 1;
  }
  for (const place of places()) await connectOne(place);
  return 0;
}

function disconnect(): number {
  for (const place of places()) {
    const current = read(place.hooksPath);
    if (current === undefined) continue;
    const restored = planDisconnect(
      current,
      read(backupOf(place)),
      place.command,
      undefined,
      undefined,
      place.target,
    );
    // There was no hooks file before connecting: take ours away rather than leave an empty file Codex can't read.
    if (restored === "") rmSync(place.hooksPath);
    else writeAtomically(place.hooksPath, restored);
    console.log(`Disconnected ${place.label}.`);
  }
  console.log("Your own Codex hooks are kept, and Claude Code's connection is untouched.");
  return 0;
}

/** `status`: exit code 0 when every Codex found is connected, 1 when hooks are missing. Changes nothing. */
function status(): number {
  return places().every(
    (place) =>
      planConnect(read(place.hooksPath), place.command, undefined, undefined, place.target).added.length ===
      0,
  )
    ? 0
    : 1;
}

const action = process.argv[2];
process.exitCode =
  action === "connect"
    ? await connect()
    : action === "disconnect"
      ? disconnect()
      : action === "status"
        ? status()
        : (console.error("Usage: codex-connect-cli <connect|disconnect|status>"), 2);
