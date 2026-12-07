import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

/** Git's config is a few hundred bytes; a bigger file is not one we trust, so it is never read. */
const MAX_CONFIG_BYTES = 64 * 1024;

/** A repository name that is safe to show: letters, digits, dots, dashes and underscores. */
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/**
 * The last path segment of a remote's address, without a trailing slash or ".git": "parks-and-recs" from
 * `https://github.com/o/parks-and-recs.git`, `git@github.com:o/parks-and-recs.git` or `ssh://git@host:22/a/b/c.git`.
 * The owner, host and any token in the address are dropped here and never leave this function.
 */
function nameFromRemote(address: string): string | undefined {
  const last = address
    .trim()
    .replace(/\/+$/, "")
    .split(/[/:]/)
    .at(-1)
    ?.replace(/\.git$/, "");
  return last !== undefined && SAFE_NAME.test(last) ? last : undefined;
}

/** The first `url =` under `[remote "origin"]` in a git config's text. */
function originAddress(config: string): string | undefined {
  let inOrigin = false;
  for (const line of config.split(/\r?\n/)) {
    const text = line.trim();
    if (text.startsWith("[")) {
      inOrigin = /^\[remote\s+"origin"\]$/.test(text);
      continue;
    }
    const match = inOrigin ? /^url\s*=\s*(.+)$/.exec(text) : null;
    if (match?.[1] !== undefined) return match[1];
  }
  return undefined;
}

/** What `.git/config` says the origin is called, or undefined (no config, too big, no origin, odd name). */
function repositoryName(repo: string): string | undefined {
  const file = join(repo, ".git", "config");
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed file inside a repository folder
    if (statSync(file).size > MAX_CONFIG_BYTES) return undefined;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- a fixed file inside a repository folder
    const fd = openSync(file, "r");
    try {
      const buffer = Buffer.alloc(MAX_CONFIG_BYTES);
      const bytes = readSync(fd, buffer, 0, MAX_CONFIG_BYTES, 0);
      const address = originAddress(buffer.subarray(0, bytes).toString("utf8"));
      return address === undefined ? undefined : nameFromRemote(address);
    } finally {
      closeSync(fd);
    }
  } catch {
    // A worktree (`.git` is a file), no config, unreadable: the folder's own name is used instead.
    return undefined;
  }
}

/** The repository named after its origin, else after its folder. */
const nameOf = (repo: string): string => repositoryName(repo) ?? basename(repo);

/** The one folder directly inside `dir` that is a repository, when there is exactly one; otherwise undefined. */
function onlyRepositoryIn(dir: string): string | undefined {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- lists the session's own start folder
    const repos = readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(dir, entry.name))
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- only checks for existence
      .filter((child) => existsSync(join(child, ".git")));
    return repos.length === 1 ? repos[0] : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The project's name, never the path:
 * 1. The repository the session works in: walk up from the working folder to the folder holding `.git`. Its name is
 *    its origin's name on GitHub (or another host) when it has one, so a clone in a folder called "office" is still
 *    "parks-and-recs"; else the folder's own name.
 * 2. No repository above, but exactly one repository directly inside the start folder (a Claude cloud thread starts
 *    in its home folder, with the repository one level down): that repository's name.
 * 3. Otherwise the start folder's own name, unless it is a home or system folder: then the reserved `unknown`.
 */
export function projectNameFor(cwd: string): string {
  const start = fromWindowsPath(cwd);
  let dir = start;
  for (;;) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- only checks for existence
    if (existsSync(join(dir, ".git"))) return nameOf(dir);
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  const inside = onlyRepositoryIn(cwd);
  return inside === undefined ? folderName(start) : nameOf(inside);
}

/** The reserved name for work that has no sensible project name; the office shows it as "Other work". */
export const UNKNOWN_PROJECT = "unknown";

const GENERIC_FOLDERS = new Set(["user", "root", "home", "tmp", "temp", "var", "usr", "opt"]);

/**
 * A plain folder's name, unless it is a home or system folder (the person's home, the temporary folder, "user",
 * "root"...): those say nothing about the work, so they report the reserved name instead.
 */
function folderName(folder: string): string {
  const name = basename(folder);
  const generic =
    name === "" ||
    GENERIC_FOLDERS.has(name.toLowerCase()) ||
    [homedir(), tmpdir()].some((known) => fromWindowsPath(known) === folder);
  return generic ? UNKNOWN_PROJECT : name;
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
