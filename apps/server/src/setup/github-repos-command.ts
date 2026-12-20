/**
 * `npm run office:github-repos`: which GitHub repositories the office reads pull request state from, on this
 * computer (read-pr-state-for-phases). This clone's own repository is read without anything typed; this command
 * adds or removes the others in office.env (readable only by you), so nobody edits a file by hand. It never prints
 * the read token.
 */
import {
  parseRepoList,
  parseRepoName,
  repoWithout,
  reposWith,
  resolveReadRepos,
  type ReadRepoSource,
} from "@parks-and-recs/core";
import { join } from "node:path";
import { settingOf, withReplacedSetting } from "./office-env-file.ts";
import type { SetupSystem } from "./setup-system.ts";

export interface ReposOutcome {
  readonly ok: boolean;
  readonly lines: readonly string[];
}

const PRIVATE = 0o600;
const NAME = "GITHUB_REPOS";
const USAGE =
  "Usage: npm run office:github-repos            (finds the repositories in ~/dev and asks before saving)\n       npm run office:github-repos -- add owner/name [owner/name ...]\n       npm run office:github-repos -- remove owner/name\n       npm run office:github-repos -- list\n       npm run office:github-repos -- status [owner/repo#12]";
const RESTART = "Then restart the office to use it: npm run office:restart";
const TOKEN_HINT =
  "Reading also needs a read-only GitHub token: see docs/github-read-token.md (one line in office.env, then restart).";

const WORDS: Record<ReadRepoSource, string> = {
  clone: "this clone",
  added: "added on this computer",
  roster: "listed in team/roster.yaml",
  notes: "from notes",
};

export function githubReposCommand(
  system: SetupSystem,
  args: readonly string[],
  originUrl: string | undefined,
): ReposOutcome {
  const path = join(system.officeHome, "office.env");
  const env = system.readFile(path) ?? "";
  const added = settingOf(env, NAME);
  const hasToken = (settingOf(env, "GITHUB_READ_TOKEN") ?? "") !== "";
  const [mode, ...names] = args;
  const read = (value: string | undefined) =>
    resolveReadRepos({
      ...(originUrl !== undefined ? { originUrl } : {}),
      ...(value !== undefined ? { added: value } : {}),
    });
  const listing = (value: string | undefined): string[] => {
    const repos = read(value);
    return repos.length === 0
      ? ["No repositories are read yet."]
      : ["Repositories the office reads:", ...repos.map((r) => `  ${r.repo} (${WORDS[r.source]})`)];
  };

  if (mode === "list") {
    return { ok: true, lines: [...listing(added), ...(hasToken ? [] : [TOKEN_HINT])] };
  }
  if ((mode !== "add" && mode !== "remove") || names.length === 0) return { ok: false, lines: [USAGE] };

  const bad = names.filter((n) => parseRepoName(n) === undefined);
  if (bad.length > 0) {
    return {
      ok: false,
      lines: [
        `Not a repository name: ${bad.join(", ")}. Nothing was changed.`,
        "Write it as owner/name, such as acme/hub.",
        USAGE,
      ],
    };
  }
  const own = read(undefined).find((r) => r.source === "clone")?.repo;
  const lines: string[] = [];
  let next = added ?? "";
  for (const name of parseRepoList(names.join(" "))) {
    if (mode === "add") {
      if (own?.toLowerCase() === name.toLowerCase())
        lines.push(`${name} is this clone's own repository: already read.`);
      else next = reposWith(next, name);
    } else {
      next = repoWithout(next, name);
    }
  }
  if (next !== (added ?? "")) {
    system.writeFile(path, withReplacedSetting(env, NAME, next), PRIVATE);
    lines.push(...listing(next), RESTART);
  }
  if (mode === "add" && !hasToken) lines.push(TOKEN_HINT);
  return { ok: true, lines };
}
