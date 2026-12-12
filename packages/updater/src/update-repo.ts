/**
 * Which GitHub project the office updates from (work-for-forks-and-clones).
 *
 * Order: the project named in office.env, then the copy's own `origin`, then the original project. The result
 * ends up in `gh api` paths, so it must look exactly like `owner/name` and nothing else.
 */

/** The original project: used when the copy does not say where it came from. */
export const UPSTREAM_REPO = "lcnunes09/parks-and-recs";

const NAME = "[A-Za-z0-9_.-]+";
const REPO = new RegExp(`^${NAME}/${NAME}$`);
const GITHUB_REMOTE = new RegExp(
  `^(?:https://github\\.com/|git@github\\.com:|ssh://git@github\\.com/)(${NAME}/${NAME}?)(?:\\.git)?/?$`,
);

export function isRepoName(value: string): boolean {
  return REPO.test(value) && !value.split("/").some((part) => part === "." || part === "..");
}

/** `owner/name` from a github.com remote address (https or ssh), or undefined for anything else. */
export function parseGithubRemote(url: string): string | undefined {
  const match = GITHUB_REMOTE.exec(url.trim());
  const repo = match?.[1];
  return repo !== undefined && isRepoName(repo) ? repo : undefined;
}

export function resolveUpdateRepo(sources: { setting?: string; originUrl?: string }): string {
  const named = sources.setting?.trim();
  if (named !== undefined && isRepoName(named)) return named;
  return parseGithubRemote(sources.originUrl ?? "") ?? UPSTREAM_REPO;
}
