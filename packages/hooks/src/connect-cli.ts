import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { answersOn } from "./answer-hook.ts";
import { ask, readIfThere as read, writeAtomically, writeBackup } from "./cli-io.ts";
import {
  addNoteToFile,
  noteIsInFile,
  refreshApprovedNoteDetailed,
  removeNoteFromFile,
} from "./personal-notes-files.ts";
import { NOTE_RULES } from "./personal-notes.ts";
import { clearApproval, recordApproval, repairConnection } from "./repair.ts";
import { linkTeam, planTeamLinks, unlinkTeam } from "./team-links.ts";
import { withoutPlanLine } from "./plan-line-settings.ts";
import { answerCommand, gateCommand, planConnect, planDisconnect, reporterCommand } from "./settings.ts";
import {
  CLAUDE_WINDOWS_TARGET,
  claudeWindowsCommand,
  locateWindowsClaudeSettings,
} from "./windows-claude.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the owner's own ~/.claude/settings.json and office folder, never outside input. */

const settingsPath = join(homedir(), ".claude", "settings.json");
const backupPath = `${settingsPath}.parks-and-recs-backup`;
const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const officeCurrent = join(officeHome, "current");
const command = (hook: string): string => reporterCommand(process.execPath, officeCurrent, hook);
const answer = answerCommand(process.execPath, officeCurrent);
// The model gate is always on: without an office answer it falls back to Claude Code's own prompt.
const gate = gateCommand(process.execPath, officeCurrent);

const teamSource = join(officeCurrent, "team", "agents");
const teamTarget = join(homedir(), ".claude", "agents");

/** Offers the team's helpers to every project on this computer (one-teammate-per-thread); asks first. */
async function offerTeam(): Promise<void> {
  const plan = planTeamLinks(teamSource, teamTarget);
  for (const name of plan.yours) console.log(`Keeping your own ${name} in ${teamTarget}.`);
  if (plan.toLink.length === 0) return;
  console.log(
    `\nThis also makes the team's helpers available to every project on this computer, by linking:\n`,
  );
  for (const name of plan.toLink) console.log(`  ${join(teamTarget, name)} -> ${join(teamSource, name)}`);
  console.log("\nNothing you already have is replaced, and disconnecting removes only these links.");
  if (!(await ask("Link the team? [y/N] "))) {
    console.log("The team was not linked.");
    return;
  }
  console.log(`Linked ${String(linkTeam(teamSource, teamTarget).length)} helpers.`);
}

const notePath = join(homedir(), ".claude", "CLAUDE.md");

/**
 * Offers the office's standing rules as a managed block in your personal instructions (connect-every-project);
 * asks first. Only Claude on this computer reads that file: cloud project threads never do.
 */
async function offerNote(): Promise<void> {
  if (noteIsInFile(notePath)) return;
  console.log(`\nOptionally, this adds a short block of standing rules to ${notePath}:\n`);
  for (const rule of NOTE_RULES) console.log(`  - ${rule}`);
  console.log(
    "\nIt sits between two marker lines, never touches your other lines, a backup is kept, and disconnecting removes\n" +
      "exactly that block. Claude threads that run in the cloud do not read this file; paste the same rules into each\n" +
      "cloud project's own instructions (the office's Connections card and docs/working-with-parks-and-recs.md show them).",
  );
  if (!(await ask("Add the standing rules? [y/N] "))) {
    console.log("The standing rules were not added.");
    return;
  }
  addNoteToFile(notePath);
  console.log("Added.");
}

/** The connect plan for the current settings: nothing to add means Claude Code is already connected. */
function currentPlan(): ReturnType<typeof planConnect> & { readonly answering: boolean } {
  // The waiting hook only when you switched on answering from the office in office.env.
  const answering = answersOn(read(join(officeHome, "office.env")) ?? "");
  return { ...planConnect(read(settingsPath), command, answering ? answer : undefined, gate), answering };
}

/** `status`: exit code 0 when connected, 1 when hooks are missing. Changes nothing (used by office:setup). */
function status(): number {
  return currentPlan().added.length === 0 ? 0 : 1;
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

interface WindowsClaudePlace {
  readonly settingsPath: string;
  readonly backupPath: string;
  readonly command: (hook: string) => string;
  readonly answer: string;
  readonly gate: string;
}

function windowsClaudePlace(): WindowsClaudePlace | undefined {
  const winSettingsPath = locateWindowsClaudeSettings(process.env, runWindows);
  const distro = process.env.WSL_DISTRO_NAME;
  if (winSettingsPath === undefined || distro === undefined) return undefined;
  return {
    settingsPath: winSettingsPath,
    backupPath: `${winSettingsPath}.parks-and-recs-backup`,
    command: (hook) => claudeWindowsCommand(distro, process.execPath, officeCurrent, "report.ts", hook),
    answer: claudeWindowsCommand(distro, process.execPath, officeCurrent, "answer.ts", "PermissionRequest"),
    gate: claudeWindowsCommand(distro, process.execPath, officeCurrent, "model-gate-cli.ts", "PreToolUse"),
  };
}

/** Offers to connect the Windows Claude Desktop app's settings file when running inside WSL; asks first. */
async function offerWindowsClaude(answering: boolean): Promise<void> {
  const win = windowsClaudePlace();
  if (win === undefined) return;
  const original = read(win.settingsPath);
  const plan = planConnect(
    original,
    win.command,
    answering ? win.answer : undefined,
    win.gate,
    CLAUDE_WINDOWS_TARGET,
  );
  if (plan.added.length === 0) {
    console.log("\nWindows Claude Desktop app is already connected to the office. Nothing to change.");
    return;
  }
  console.log(
    `\nFor the Windows Claude Desktop app, this adds ${String(plan.added.length)} background hooks to ${win.settingsPath}:\n`,
  );
  for (const { hook, command: line } of plan.added) console.log(`  ${hook}: ${line}`);
  console.log("\nThey send only: the moment, the tool's name, the project folder's name and the session id.");
  if (answering) {
    console.log(
      "OFFICE_ANSWERS=on: the PermissionRequest waiting hook also sends the command or file an agent asks about, so\n" +
        "you can Approve or Deny it from Needs you. The office keeps it in memory only, while the question is open.",
    );
  }
  console.log(`Your current Windows settings are backed up to ${win.backupPath} first.\n`);
  if (!(await ask("Connect Windows Claude Desktop app? [y/N] "))) {
    console.log("Windows Claude Desktop app was not changed.");
    return;
  }
  writeBackup(win.backupPath, original);
  writeAtomically(win.settingsPath, plan.newText);
  console.log("Connected Windows Claude Desktop app. New desktop sessions will show up in the office.");
}

async function connect(): Promise<number> {
  if (!existsSync(join(officeCurrent, "packages", "hooks", "src", "report.ts"))) {
    console.log("The office is not installed yet. Run `npm run office:update` first, then try again.");
    return 1;
  }
  const original = read(settingsPath);
  const plan = currentPlan();
  const { answering } = plan;
  if (plan.added.length === 0) {
    recordApproval(officeHome);
    console.log("Claude Code is already connected to the office. Nothing to change.");
    await offerWindowsClaude(answering);
    await offerTeam();
    await offerNote();
    return 0;
  }
  console.log(`This adds ${String(plan.added.length)} background hooks to ${settingsPath}:\n`);
  for (const { hook, command: line } of plan.added) console.log(`  ${hook}: ${line}`);
  console.log("\nThey send only: the moment, the tool's name, the project folder's name and the session id.");
  if (answering) {
    console.log(
      "OFFICE_ANSWERS=on: the PermissionRequest waiting hook also sends the command or file an agent asks about, so\n" +
        "you can Approve or Deny it from Needs you. The office keeps it in memory only, while the question is open.",
    );
  }
  console.log(`Your current settings are backed up to ${backupPath} first.\n`);
  if (!(await ask("Connect? [y/N] "))) {
    console.log("Nothing was changed.");
    return 0;
  }
  writeBackup(backupPath, original);
  writeAtomically(settingsPath, plan.newText);
  recordApproval(officeHome);
  console.log("Connected. New Claude Code sessions will show up in the office.");
  await offerWindowsClaude(answering);
  await offerTeam();
  await offerNote();
  return 0;
}

/** `repair`: run by parks-update. Puts back hooks a settings reset removed, only where you connected before. */
function repair(): number {
  const result = repairConnection({
    settingsPath,
    backupPath,
    officeHome,
    command,
    answer: currentPlan().answering ? answer : undefined,
    gate,
  });
  if (result.status === "repaired") {
    console.log(
      `Repaired the Claude Code connection: put back ${String(result.restored)} office hooks in ${settingsPath} (backup: ${backupPath}).`,
    );
  } else if (result.status === "unreadable") {
    console.log(
      `Left ${settingsPath} alone: it is not valid settings. Fix it, then run npm run office:connect-claude.`,
    );
  }
  const rules = refreshApprovedNoteDetailed(notePath, officeHome);
  if (rules !== "not connected" && rules.status === "refreshed")
    console.log(
      `Refreshed the standing rules (${String(rules.added)} ${rules.added === 1 ? "line" : "lines"} added) in ${notePath} (backup: ${notePath}.parks-and-recs-backup).`,
    );
  else if (rules !== "not connected" && rules.status === "damaged") {
    console.log(
      `Left ${notePath} alone: the standing rules block is incomplete. Fix it or run npm run office:disconnect-claude.`,
    );
  }
  return 0;
}

function disconnect(): number {
  clearApproval(officeHome);
  const unlinked = unlinkTeam(teamSource, teamTarget);
  if (unlinked.length > 0) console.log(`Removed ${String(unlinked.length)} team helper links.`);
  if (removeNoteFromFile(notePath) === "removed") console.log("Removed the standing rules block.");
  const current = read(settingsPath);
  if (current === undefined) {
    console.log("There is no Claude Code settings file, so nothing to disconnect.");
  } else {
    // The office's status line goes too (show-work-tokens); a status line of your own stays.
    const withoutHooks = planDisconnect(current, read(backupPath), command, answer, gate);
    writeAtomically(settingsPath, withoutPlanLine(withoutHooks));
    console.log("Disconnected. Your own hooks, status line and settings are kept.");
  }
  const win = windowsClaudePlace();
  if (win !== undefined) {
    const winCurrent = read(win.settingsPath);
    if (winCurrent !== undefined) {
      const winWithoutHooks = planDisconnect(
        winCurrent,
        read(win.backupPath),
        win.command,
        win.answer,
        win.gate,
        CLAUDE_WINDOWS_TARGET,
      );
      writeAtomically(win.settingsPath, withoutPlanLine(winWithoutHooks));
      console.log("Disconnected Windows Claude Desktop app. Its own hooks and settings are kept.");
    }
  }
  return 0;
}

const action = process.argv[2];
process.exitCode =
  action === "connect"
    ? await connect()
    : action === "disconnect"
      ? disconnect()
      : action === "status"
        ? status()
        : action === "repair"
          ? repair()
          : (console.error("Usage: connect-cli <connect|disconnect|status|repair>"), 2);
