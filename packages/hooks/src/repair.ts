import { rmSync } from "node:fs";
import { join } from "node:path";
import { readIfThere, writeAtomically, writeBackup } from "./cli-io.ts";
import { planConnect } from "./settings.ts";

/*
 * Repair on update (connect-every-project): when an update finds that a computer the owner connected has lost the
 * office's hooks (a settings file was replaced, say), it puts them back, keeps a backup and says so in one line.
 * "Asks first" stays true: only a connection the owner approved before is repaired. A computer she never connected is
 * left alone (the Connections card names it).
 *
 * The approval is a small file in the office's own folder, written when she says yes to the connect command, or the
 * first time an update finds the hooks already in place (their presence is her earlier yes).
 */

export const approvalsPath = (officeHome: string): string => join(officeHome, "connect-approved.json");

const targetsIn = (text: string | undefined): Record<string, unknown> => {
  try {
    const parsed: unknown = text === undefined ? {} : JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
};

/** Writes down that the owner approved connecting Claude Code on this computer. */
export function recordApproval(officeHome: string): void {
  const path = approvalsPath(officeHome);
  writeAtomically(
    path,
    `${JSON.stringify({ ...targetsIn(readIfThere(path)), claudeCode: true }, null, 2)}\n`,
  );
}

/** Forgets the approval when she disconnects, so an update never undoes a disconnect. */
export function clearApproval(officeHome: string): void {
  rmSync(approvalsPath(officeHome), { force: true });
}

export const isApproved = (officeHome: string): boolean =>
  targetsIn(readIfThere(approvalsPath(officeHome))).claudeCode === true;

export interface RepairInput {
  readonly settingsPath: string;
  readonly backupPath: string;
  readonly officeHome: string;
  readonly command: (hook: string) => string;
  readonly answer?: string | undefined;
  readonly gate?: string | undefined;
}

export type RepairResult =
  | { readonly status: "complete" }
  | { readonly status: "repaired"; readonly restored: number }
  | { readonly status: "not-approved" }
  | { readonly status: "unreadable" };

export function repairConnection(input: RepairInput): RepairResult {
  const original = readIfThere(input.settingsPath);
  let plan: ReturnType<typeof planConnect>;
  try {
    plan = planConnect(original, input.command, input.answer, input.gate);
  } catch {
    return { status: "unreadable" };
  }
  if (plan.added.length === 0) {
    // Hooks in place: that is her earlier yes, so a later reset can be put back.
    if (original !== undefined && !isApproved(input.officeHome)) recordApproval(input.officeHome);
    return { status: "complete" };
  }
  if (!isApproved(input.officeHome)) return { status: "not-approved" };
  writeBackup(input.backupPath, original);
  writeAtomically(input.settingsPath, plan.newText);
  return { status: "repaired", restored: plan.added.length };
}
