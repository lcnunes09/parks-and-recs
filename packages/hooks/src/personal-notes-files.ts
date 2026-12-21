import { rmSync } from "node:fs";
import { readIfThere, writeAtomically, writeBackup } from "./cli-io.ts";
import { countRulesToAdd, hasNote, planAddNote, planRemoveNote } from "./personal-notes.ts";
import { isApproved } from "./repair.ts";

/** Whether the owner's instructions file already holds the managed block. */
export const noteIsInFile = (path: string): boolean => hasNote(readIfThere(path) ?? "");

/** Adds or refreshes the block, backing the file up first (only when there is something to keep). */
export function addNoteToFile(path: string): "added" | "already there" {
  const original = readIfThere(path);
  const plan = planAddNote(original);
  if (!plan.changed) return "already there";
  if (original !== undefined) writeBackup(`${path}.parks-and-recs-backup`, original);
  writeAtomically(path, plan.newText);
  return "added";
}

/** Takes the block out. A file that held nothing else is removed with it; the backup is left for the owner. */
export function removeNoteFromFile(path: string): "removed" | "absent" {
  const current = readIfThere(path);
  if (current === undefined || !hasNote(current)) return "absent";
  const left = planRemoveNote(current);
  if (left.trim() === "") rmSync(path);
  else writeAtomically(path, left);
  return "removed";
}

/**
 * Brings a block that is already in the file up to the current rules (run by the update). It never adds a block
 * where there is none, writes nothing when the block is current, and leaves a damaged block alone.
 */
export function refreshNoteInFile(path: string): "refreshed" | "current" | "absent" | "damaged" {
  return refreshNoteDetailed(path).status;
}

export interface NoteRefresh {
  readonly status: "refreshed" | "current" | "absent" | "damaged";
  /** How many rule lines the refresh added (0 unless refreshed). */
  readonly added: number;
}

/** Same as `refreshNoteInFile`, and also says how many rule lines were added, for the update's one-line note. */
export function refreshNoteDetailed(path: string): NoteRefresh {
  const original = readIfThere(path);
  if (original === undefined || !hasNote(original)) {
    try {
      // `hasNote` also says no for a damaged pair of markers; planning tells the two cases apart.
      if (original !== undefined) planRemoveNote(original);
    } catch {
      return { status: "damaged", added: 0 };
    }
    return { status: "absent", added: 0 };
  }
  const plan = planAddNote(original);
  if (!plan.changed) return { status: "current", added: 0 };
  // Keep the first backup: it may hold her file as it was before the office ever touched it.
  const backup = `${path}.parks-and-recs-backup`;
  if (readIfThere(backup) === undefined) writeBackup(backup, original);
  writeAtomically(path, plan.newText);
  return { status: "refreshed", added: countRulesToAdd(original) };
}

/** The update's call: only on a computer she connected (disconnecting forgets that), so a disconnect stays one. */
export function refreshApprovedNote(
  path: string,
  officeHome: string,
): ReturnType<typeof refreshNoteInFile> | "not connected" {
  return isApproved(officeHome) ? refreshNoteInFile(path) : "not connected";
}

/** The update's call with the count of added lines, for the one-line note. */
export function refreshApprovedNoteDetailed(path: string, officeHome: string): NoteRefresh | "not connected" {
  return isApproved(officeHome) ? refreshNoteDetailed(path) : "not connected";
}
