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
    return 0;
  }
  // The office's status line goes too (show-work-tokens); a status line of your own stays.
  const withoutHooks = planDisconnect(current, read(backupPath), command, answer, gate);
  writeAtomically(settingsPath, withoutPlanLine(withoutHooks));
  console.log("Disconnected. Your own hooks, status line and settings are kept.");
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
