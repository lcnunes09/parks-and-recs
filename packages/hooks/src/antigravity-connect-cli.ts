import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  ANTIGRAVITY_PLUGIN_NAME,
  antigravityCommand,
  antigravityWindowsCommand,
  buildAntigravityPluginFiles,
  locateWindowsAntigravityPluginDir,
} from "./antigravity-plugin.ts";
import { ask, writeAtomically } from "./cli-io.ts";

/*
 * `npm run office:connect-antigravity` / `office:disconnect-antigravity` (add-antigravity-agent):
 * installs a single toggleable Antigravity plugin (`~/.gemini/config/plugins/parks-and-recs/` and, on WSL,
 * the Windows copy under `%USERPROFILE%\.gemini\config\plugins\parks-and-recs\`). Never touches
 * `~/.gemini/config/config.json` or any other plugin/rule/agent.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the owner's own Antigravity plugin folders and office folder, never outside input. */

const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const officeCurrent = join(officeHome, "current");

interface Place {
  readonly label: string;
  readonly pluginDir: string;
  readonly command: (hook: string) => string;
}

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
    label: "Antigravity",
    pluginDir: join(homedir(), ".gemini", "config", "plugins", ANTIGRAVITY_PLUGIN_NAME),
    command: (hook) => antigravityCommand(process.execPath, officeCurrent, hook),
  };
  const winDir = locateWindowsAntigravityPluginDir(process.env, runWindows);
  const distro = process.env.WSL_DISTRO_NAME;
  if (winDir === undefined || distro === undefined) return [here];
  return [
    here,
    {
      label: "Antigravity (Windows app)",
      pluginDir: winDir,
      command: (hook) => antigravityWindowsCommand(distro, process.execPath, officeCurrent, hook),
    },
  ];
}

function readTeamAgents(repoRoot: string): Map<string, string> {
  const dir = join(repoRoot, "team", "agents");
  const agents = new Map<string, string>();
  if (!existsSync(dir)) return agents;
  for (const name of readdirSync(dir).sort()) {
    if (!/^[a-z0-9][a-z0-9-]*\.md$/.test(name)) continue;
    agents.set(name, readFileSync(join(dir, name), "utf8"));
  }
  return agents;
}

function readOfficeVersion(repoRoot: string): string {
  try {
    const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8")) as { version?: unknown };
    return typeof pkg.version === "string" && pkg.version !== "" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

const backupOf = (place: Place): string => `${place.pluginDir}.parks-and-recs-backup`;

async function connectOne(place: Place, version: string, agents: ReadonlyMap<string, string>): Promise<void> {
  const files = buildAntigravityPluginFiles({ version, command: place.command, agents });
  console.log(`For ${place.label}, this installs ${String(files.size)} files into ${place.pluginDir}:\n`);
  for (const rel of files.keys()) console.log(`  ${rel}`);
  console.log(
    "\nHooks send only: the moment, tool name, model, project name, session id, and matched Role/Feature labels.",
  );
  console.log("Never your prompts, replies, code, commands, file paths, transcripts, or keys.");
  console.log("Your other Antigravity plugins, rules, custom agents, and config.json are never touched.\n");
  if (!(await ask(`Connect ${place.label}? [y/N] `))) {
    console.log("Nothing was changed.\n");
    return;
  }
  if (existsSync(place.pluginDir)) {
    rmSync(backupOf(place), { recursive: true, force: true });
    cpSync(place.pluginDir, backupOf(place), { recursive: true });
  }
  for (const [rel, content] of files.entries()) {
    writeAtomically(join(place.pluginDir, rel), content);
  }
  console.log(`Connected ${place.label}. Antigravity picks up the plugin automatically.\n`);
}

async function connect(): Promise<number> {
  if (!existsSync(join(officeCurrent, "packages", "hooks", "src", "antigravity-report.ts"))) {
    console.log(
      "The office is not installed yet, or is too old. Run `npm run office:update` first, then try again.",
    );
    return 1;
  }
  const agents = readTeamAgents(officeCurrent);
  const version = readOfficeVersion(officeCurrent);
  for (const place of places()) await connectOne(place, version, agents);
  return 0;
}

function disconnect(): number {
  for (const place of places()) {
    if (!existsSync(place.pluginDir)) continue;
    rmSync(place.pluginDir, { recursive: true, force: true });
    console.log(`Disconnected ${place.label}.`);
  }
  console.log("Your other Antigravity customizations, Claude Code, and Codex connections are untouched.");
  return 0;
}

function status(): number {
  return places().every((place) => existsSync(join(place.pluginDir, "hooks.json"))) ? 0 : 1;
}

const action = process.argv[2];
process.exitCode =
  action === "connect"
    ? await connect()
    : action === "disconnect"
      ? disconnect()
      : action === "status"
        ? status()
        : (console.error("Usage: antigravity-connect-cli <connect|disconnect|status>"), 2);
