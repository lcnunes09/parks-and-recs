import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the owner's own tool settings files and office folder, never outside input. */

/** The file's text, or undefined when it does not exist. */
export const readIfThere = (path: string): string | undefined =>
  existsSync(path) ? readFileSync(path, "utf8") : undefined;

/** Write to a temporary file, then rename: the tool never sees a half-written settings file. */
export function writeAtomically(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const mode = existsSync(path) ? statSync(path).mode & 0o777 : 0o600;
  const temporary = `${path}.parks-and-recs-tmp`;
  writeFileSync(temporary, text, { mode });
  chmodSync(temporary, mode);
  renameSync(temporary, path);
}

/** Keeps the file as it was before connecting (empty when there was none), readable only by you. */
export function writeBackup(path: string, original: string | undefined): void {
  writeFileSync(path, original ?? "", { mode: 0o600 });
}

/** Asks a yes/no question; only "y" or "yes" means yes. */
export async function ask(question: string): Promise<boolean> {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return /^y(es)?$/i.test((await prompt.question(question)).trim());
  } finally {
    prompt.close();
  }
}
