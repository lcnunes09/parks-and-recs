/**
 * `npm run office:github-repos -- status [owner/repo#12]`: asks GitHub, once, the same question the office asks, and
 * says in plain words what came back for each repository. It prints whether a read token is set, never the token.
 * Giving a pull request ("owner/repo#12") also tells what GitHub says about that one.
 */
import {
  parseRepoName,
  resolveReadRepos,
  type PullRequestSource,
  type ReadRepoSource,
} from "@parks-and-recs/core";
import { join } from "node:path";
import { GithubRefusedError } from "../github/github-pull-requests.ts";
import { settingOf } from "./office-env-file.ts";
import type { SetupSystem } from "./setup-system.ts";
import type { ReposOutcome } from "./github-repos-command.ts";

const WORDS: Record<ReadRepoSource, string> = {
  clone: "this clone",
  added: "added on this computer",
  roster: "listed in team/roster.yaml",
  notes: "from notes",
};
const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? "" : "s"}`;

export async function githubReposStatus(
  system: SetupSystem,
  originUrl: string | undefined,
  source: PullRequestSource,
  pullRequest?: string,
): Promise<ReposOutcome> {
  const env = system.readFile(join(system.officeHome, "office.env")) ?? "";
  const hasToken = (settingOf(env, "GITHUB_READ_TOKEN") ?? "") !== "";
  const repos = resolveReadRepos({
    ...(originUrl !== undefined ? { originUrl } : {}),
    ...(settingOf(env, "GITHUB_REPOS") !== undefined ? { added: settingOf(env, "GITHUB_REPOS") ?? "" } : {}),
  });
  const lines = [`Read token: ${hasToken ? "set" : "not set (see docs/github-read-token.md)"}`];
  if (repos.length === 0) lines.push("No repositories are read yet.");
  if (!hasToken || repos.length === 0) return { ok: false, lines };

  const wanted = pullRequest === undefined ? undefined : /^(.+)#(\d+)$/.exec(pullRequest.trim());
  const wantedRepo = wanted?.[1] === undefined ? undefined : parseRepoName(wanted[1]);
  let found: string | undefined;
  let ok = true;
  for (const { repo, source: from } of repos) {
    // eslint-disable-next-line security/detect-object-injection -- `from` is one of three fixed words
    const label = `${repo} (${WORDS[from]})`;
    try {
      const records = await source.list(repo);
      const merged = records.filter((r) => r.state === "merged").length;
      lines.push(`${label}: read, ${plural(records.length, "pull request")}, ${String(merged)} merged`);
      const hit = records.find(
        (r) =>
          wanted != null &&
          repo.toLowerCase() === wantedRepo?.toLowerCase() &&
          r.number === Number(wanted[2]),
      );
      if (hit !== undefined) found = hit.state;
    } catch (error) {
      ok = false;
      lines.push(
        error instanceof GithubRefusedError
          ? `${label}: GitHub refused the token (it cannot see this repository, or it has run out)`
          : `${label}: could not reach GitHub`,
      );
    }
  }
  if (pullRequest !== undefined) {
    if (wantedRepo === undefined || wanted === null || wanted === undefined) {
      lines.push(`${pullRequest}: not a pull request name (write owner/repo#12)`);
    } else if (!repos.some((r) => r.repo.toLowerCase() === wantedRepo.toLowerCase())) {
      lines.push(
        `${wantedRepo} is not one of the repositories read: add it with npm run office:github-repos -- add ${wantedRepo}`,
      );
    } else {
      lines.push(`${pullRequest}: ${found ?? "not found among the 100 most recently updated pull requests"}`);
    }
  }
  return { ok, lines };
}
