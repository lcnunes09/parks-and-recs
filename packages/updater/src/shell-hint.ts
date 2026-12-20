/* eslint-disable security/detect-non-literal-fs-filename -- fixed shell file names inside the owner's home folder */
import { readFileSync } from "node:fs";
import { join } from "node:path";
/**
 * Spots a missing `parks-update` (quiet-publish-reporter). The command is a shell function that the setup command
 * adds to your shell's settings file; on a computer where setup was never run (or a different shell reads a different
 * file) the shell says only "command not found". This turns that into the one command that fixes it.
 *
 * `texts` are the contents of the shell settings files that could be read (undefined for one that does not exist).
 * When none could be read the shell is unknown, so nothing is claimed.
 */
const DEFINES_COMMAND = /^\s*parks-update\s*\(\)/m;

export function missingShellCommandHint(texts: readonly (string | undefined)[]): string | undefined {
  const readable = texts.filter((text): text is string => text !== undefined);
  if (readable.length === 0) return undefined;
  if (readable.some((text) => DEFINES_COMMAND.test(text))) return undefined;
  return (
    "The parks-update command is not set up in your shell yet. Run this once in the project folder, " +
    "then open a new terminal: npm run office:setup"
  );
}

/** The shell settings files a login shell may read, in the owner's home folder. */
export const SHELL_FILES = [".zshrc", ".bashrc", ".bash_profile", ".zprofile", ".profile"] as const;

/** The hint for this computer's real shell files, or undefined when the command is there or the shell is unknown. */
export function missingShellCommandHintIn(home: string): string | undefined {
  return missingShellCommandHint(
    SHELL_FILES.map((name) => {
      try {
        return readFileSync(join(home, name), "utf8");
      } catch {
        return undefined;
      }
    }),
  );
}
