/**
 * `npm run office:github-repos` (or `-- scan`): finds the GitHub repositories you already keep on this computer and
 * offers to read them, so none has to be typed (read-pr-state-for-phases). It looks one level down in ~/dev (or each
 * folder given with --root), reads only each git config's `origin` address, shows the list, and saves to office.env
 * only after you say yes. It never prints the read token.
 */
import { parseRepoList, reposWith, resolveReadRepos, unreadRepos } from "@parks-and-recs/core";
import { isAbsolute, join } from "node:path";
import { settingOf, withReplacedSetting } from "./office-env-file.ts";
import { scanLocalRepos, type LocalFolders } from "./local-repos.ts";
import type { SetupSystem } from "./setup-system.ts";

export interface ScanOutcome {
  readonly ok: boolean;
  readonly lines: readonly string[];
}

const PRIVATE = 0o600;
const NAME = "GITHUB_REPOS";
const DEFAULT_ROOT = "~/dev";
const USAGE = "Usage: npm run office:github-repos -- scan [--root /full/path/to/folder ...]";
const RESTART = "Then restart the office to use it: npm run office:restart";
const TOKEN_HINT =
  "Reading also needs a read-only GitHub token: see docs/github-read-token.md (one line in office.env, then restart).";

/** `--root` folders from the arguments (`~` is your home folder), or the default one. `undefined` means a bad option. */
function rootsOf(args: readonly string[], home: string): string[] | { readonly problem: string } {
  const roots: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args.at(i) ?? "";
    let value: string | undefined;
    if (arg === "--root") value = args.at((i += 1));
    else if (arg.startsWith("--root=")) value = arg.slice("--root=".length);
    else return { problem: `Not an option: ${arg}` };
    if (value === undefined || value === "") return { problem: "--root needs a folder." };
    const full = value === "~" ? home : value.startsWith("~/") ? join(home, value.slice(2)) : value;
    if (!isAbsolute(full))
      return { problem: `Give --root a full path (or one starting with ~/), not ${value}.` };
    roots.push(full);
  }
  return roots.length > 0 ? roots : [join(home, DEFAULT_ROOT.slice(2))];
}

export async function githubReposScan(
  system: SetupSystem,
  folders: LocalFolders,
  args: readonly string[],
  originUrl: string | undefined,
): Promise<ScanOutcome> {
  const options = args[0] === "scan" ? args.slice(1) : args;
  const roots = rootsOf(options, system.homeDir);
  if (!Array.isArray(roots)) return { ok: false, lines: [roots.problem, USAGE] };

  const path = join(system.officeHome, "office.env");
  const env = system.readFile(path) ?? "";
  const added = settingOf(env, NAME);
  const hasToken = (settingOf(env, "GITHUB_READ_TOKEN") ?? "") !== "";
  const read = resolveReadRepos({
    ...(originUrl !== undefined ? { originUrl } : {}),
    ...(added !== undefined ? { added } : {}),
  }).map((r) => r.repo);

  const found = scanLocalRepos(folders, roots);
  const fresh = unreadRepos(
    found.map((f) => f.repo),
    read,
  );
  const searched = `Looked in: ${roots.join(", ")}`;
  if (fresh.length === 0)
    return { ok: true, lines: [searched, "No new repositories found: nothing to add."] };

  const where = (repo: string) => found.find((f) => f.repo === repo)?.folder ?? "";
  system.show(
    [searched, "Found on this computer, not read yet:", ...fresh.map((r) => `  ${r}  (${where(r)})`)].join(
      "\n",
    ),
  );
  const answer = (await system.ask(`Read these ${String(fresh.length)} with the office? (y/n) `))
    .trim()
    .toLowerCase();
  if (answer !== "y" && answer !== "yes") return { ok: true, lines: ["Nothing was saved."] };

  let next = added ?? "";
  for (const repo of fresh) next = reposWith(next, repo);
  system.writeFile(path, withReplacedSetting(env, NAME, next), PRIVATE);
  const lines = [`Saved ${String(parseRepoList(next).length)} added repositories in office.env.`, RESTART];
  if (!hasToken) lines.push(TOKEN_HINT);
  return { ok: true, lines };
}
