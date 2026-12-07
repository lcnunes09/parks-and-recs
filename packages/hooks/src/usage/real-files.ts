import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { MAX_READ_BYTES, type UsageFiles, type UsageOptions } from "./read-usage.ts";

/* eslint-disable security/detect-non-literal-fs-filename -- paths are checked by readUsage (Claude Code's log
   folders) or are the office's own notes folder */

/** The real disk. Notes files are private to you (600) in a private folder (700). */
export const REAL_FILES: UsageFiles = {
  realPath: (path) => realpathSync(path),
  size: (path) => statSync(path).size,
  read: (path, start, length) => {
    const buffer = Buffer.alloc(length);
    const fd = openSync(path, "r");
    try {
      const got = readSync(fd, buffer, 0, length, start);
      return buffer.subarray(0, got);
    } finally {
      closeSync(fd);
    }
  },
  readCache: (path) => readFileSync(path, "utf8"),
  writeCache: (path, text, mode) => {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    writeFileSync(path, text, { mode });
  },
};

/** Claude Code's log folders: `$CLAUDE_CONFIG_DIR/projects`, else `~/.claude/projects`, as real paths. */
export function logRootsFrom(env: NodeJS.ProcessEnv, home = homedir()): string[] {
  const root = join(env.CLAUDE_CONFIG_DIR ?? join(home, ".claude"), "projects");
  try {
    return [realpathSync(root)];
  } catch {
    return [];
  }
}

/** Everything readUsage needs on this computer, with the notes kept in the office's own folder. */
export function realUsageOptions(env: NodeJS.ProcessEnv, officeHome: string): UsageOptions {
  return {
    files: REAL_FILES,
    logRoots: logRootsFrom(env),
    cacheDir: join(officeHome, "usage"),
    maxRead: MAX_READ_BYTES,
  };
}
