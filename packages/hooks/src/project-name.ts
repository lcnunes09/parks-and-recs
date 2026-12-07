import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

/**
 * The project's name: the folder that holds `.git` (a folder, or a file in git worktrees), found by
 * walking up from the working folder. Only the name ever leaves this function, never the path.
 */
export function projectNameFor(cwd: string): string {
  const start = fromWindowsPath(cwd);
  let dir = start;
  for (;;) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- only checks for existence
    if (existsSync(join(dir, ".git"))) return basename(dir);
    const parent = dirname(dir);
    if (parent === dir) return basename(start);
    dir = parent;
  }
}

/**
 * A folder as the Windows Codex app reports it (connect-codex-windows-app), as Ubuntu sees it: `C:\Users\x` becomes
 * `/mnt/c/Users/x`, and `\\wsl.localhost\Ubuntu\home\x` becomes `/home/x`. Any other backslash becomes a slash, so
 * only a folder's name can ever come out of `projectNameFor`, never a Windows path.
 */
export function fromWindowsPath(path: string): string {
  const inUbuntu = /^\\\\wsl(?:\.localhost|\$)\\[^\\]+(.*)$/i.exec(path);
  if (inUbuntu) return (inUbuntu[1] ?? "").replaceAll("\\", "/") || "/";
  const drive = /^([a-z]):[\\/](.*)$/i.exec(path);
  if (drive) return `/mnt/${(drive[1] ?? "").toLowerCase()}/${(drive[2] ?? "").replaceAll("\\", "/")}`;
  return path.replaceAll("\\", "/");
}
