import { existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ask, readIfThere as read, writeAtomically, writeBackup } from "./cli-io.ts";
import { CODEX_TARGET, codexReporterCommand, planConnect, planDisconnect } from "./settings.ts";

/*
 * `npm run office:connect-codex` / `office:disconnect-codex` (add-codex-agent): adds the office's reporter to Codex's
 * user hooks file, $CODEX_HOME/hooks.json (~/.codex/hooks.json by default), the same way connect-cli.ts does for
 * Claude Code: show the plan, ask, back up, write atomically. Codex then asks you to trust the new hooks (/hooks).
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the owner's own Codex hooks file and office folder, never outside input. */

const codexHome = process.env.CODEX_HOME ?? join(homedir(), ".codex");
const hooksPath = join(codexHome, "hooks.json");
const backupPath = `${hooksPath}.parks-and-recs-backup`;
const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const officeCurrent = join(officeHome, "current");
const command = (hook: string): string => codexReporterCommand(process.execPath, officeCurrent, hook);

async function connect(): Promise<number> {
  if (!existsSync(join(officeCurrent, "packages", "hooks", "src", "codex-report.ts"))) {
    console.log(
      "The office is not installed yet, or is too old. Run `npm run office:update` first, then try again.",
    );
    return 1;
  }
  const original = read(hooksPath);
  const plan = planConnect(original, command, undefined, undefined, CODEX_TARGET);
  if (plan.added.length === 0) {
    console.log("Codex is already connected to the office. Nothing to change.");
    return 0;
  }
  console.log(`This adds ${String(plan.added.length)} background hooks to ${hooksPath}:\n`);
  for (const { hook, command: line } of plan.added) console.log(`  ${hook}: ${line}`);
  console.log(
    "\nThey send only: the moment, the tool's name, the model, the project folder's name and the session id.",
  );
  console.log("Never your prompts, Codex's replies, code, commands, file paths or keys.");
  console.log(`Your current Codex hooks are backed up to ${backupPath} first.\n`);
  if (!(await ask("Connect Codex? [y/N] "))) {
    console.log("Nothing was changed.");
    return 0;
  }
  writeBackup(backupPath, original);
  writeAtomically(hooksPath, plan.newText);
  console.log(
    "Connected. Codex runs new hooks only once you trust them: start Codex, type /hooks and trust the\n" +
      "parks-and-recs-reporter hooks (in the desktop app: Review hooks). Then your Codex sessions show up in the office.",
  );
  return 0;
}

function disconnect(): number {
  const current = read(hooksPath);
  if (current === undefined) {
    console.log("There is no Codex hooks file, so nothing to disconnect.");
    return 0;
  }
  const restored = planDisconnect(current, read(backupPath), command, undefined, undefined, CODEX_TARGET);
  // There was no hooks file before connecting: take ours away rather than leave an empty file Codex can't read.
  if (restored === "") rmSync(hooksPath);
  else writeAtomically(hooksPath, restored);
  console.log(
    "Disconnected Codex. Your own Codex hooks are kept, and Claude Code's connection is untouched.",
  );
  return 0;
}

/** `status`: exit code 0 when connected, 1 when hooks are missing. Changes nothing. */
function status(): number {
  return planConnect(read(hooksPath), command, undefined, undefined, CODEX_TARGET).added.length === 0 ? 0 : 1;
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
