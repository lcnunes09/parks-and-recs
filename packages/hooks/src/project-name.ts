import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

/**
 * The project's name: the folder that holds `.git` (a folder, or a file in git worktrees), found by
 * walking up from the working folder. Only the name ever leaves this function, never the path.
 */
export function projectNameFor(cwd: string): string {
  let dir = cwd;
  for (;;) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- only checks for existence
    if (existsSync(join(dir, ".git"))) return basename(dir);
    const parent = dirname(dir);
    if (parent === dir) return basename(cwd);
    dir = parent;
  }
}
