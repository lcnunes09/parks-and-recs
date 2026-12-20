import { rmSync } from "node:fs";
import { readIfThere, writeAtomically, writeBackup } from "./cli-io.ts";
import { hasNote, planAddNote, planRemoveNote } from "./personal-notes.ts";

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
