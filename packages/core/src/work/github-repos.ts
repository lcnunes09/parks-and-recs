/**
 * Which GitHub repositories the office may read pull request state from (read-pr-state-for-phases). Pure functions,
 * so every case is a plain test. A name ends up in a GitHub address, so only a plain `owner/name` is ever kept.
 */

const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const ADDRESS =
  /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/\s]+\/[^/\s]+?)(?:\.git)?\/?$/;

/** `owner/name` from what someone typed or git printed (a plain name, or a github.com address), else undefined. */
export function parseRepoName(value: string): string | undefined {
  const text = value.trim();
  const name = ADDRESS.exec(text)?.[1] ?? text;
  if (!REPO.test(name)) return undefined;
  return name.split("/").some((part) => part === "." || part === "..") ? undefined : name;
}

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The valid names in a comma- or space-separated list, once each (the case of the first one is kept). */
export function parseRepoList(value: string | undefined): string[] {
  const kept: string[] = [];
  for (const piece of (value ?? "").split(/[\s,]+/)) {
    const name = parseRepoName(piece);
    if (name !== undefined && !kept.some((k) => same(k, name))) kept.push(name);
  }
  return kept;
}

/** The list setting with one repository added (nothing changes when it is already there). */
export function reposWith(value: string | undefined, repo: string): string {
  const list = parseRepoList(value);
  const name = parseRepoName(repo);
  if (name !== undefined && !list.some((k) => same(k, name))) list.push(name);
  return list.join(",");
}

/** The list setting with one repository taken out. */
export function repoWithout(value: string | undefined, repo: string): string {
  return parseRepoList(value)
    .filter((k) => !same(k, repo))
    .join(",");
}

/**
 * Where a repository on the list came from: this clone, added on this computer, the shared roster file, or heard
 * from the office's own notes (every note names the repository of its pull request).
 */
export type ReadRepoSource = "clone" | "added" | "roster" | "notes";

export interface ReadRepo {
  readonly repo: string;
  readonly source: ReadRepoSource;
}

/**
 * The repositories to read: this clone's own (from its git origin, so nothing has to be typed for it), then the ones
 * added on this computer, then any the roster file lists. No origin and nothing added means nothing is read.
 */
export function resolveReadRepos(sources: {
  readonly originUrl?: string;
  readonly added?: string;
  readonly roster?: readonly string[];
}): ReadRepo[] {
  const result: ReadRepo[] = [];
  const add = (repo: string | undefined, source: ReadRepoSource): void => {
    if (repo !== undefined && !result.some((r) => same(r.repo, repo))) result.push({ repo, source });
  };
  add(sources.originUrl === undefined ? undefined : parseRepoName(sources.originUrl), "clone");
  for (const repo of parseRepoList(sources.added)) add(repo, "added");
  for (const repo of sources.roster ?? []) add(parseRepoName(repo), "roster");
  return result;
}

/**
 * The address of the `origin` remote in the text of a git copy's `.git/config`. Only that one line is read, so
 * nothing else in the file (a token inside another remote's address, for instance) is ever looked at or kept.
 */
export function originUrlFromGitConfig(config: string): string | undefined {
  let inOrigin = false;
  for (const raw of config.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("[")) {
      inOrigin = /^\[remote\s+"origin"\]$/.test(line);
      continue;
    }
    if (!inOrigin) continue;
    const match = /^url\s*=\s*(.+)$/.exec(line);
    if (match?.[1] !== undefined) return match[1].trim();
  }
  return undefined;
}

/** The repositories in `found` that are not in `read`, once each, ignoring upper and lower case. */
export function unreadRepos(found: readonly string[], read: readonly string[]): string[] {
  const kept: string[] = [];
  for (const repo of found) {
    if (![...read, ...kept].some((r) => same(r, repo))) kept.push(repo);
  }
  return kept;
}

/** At most this many repositories are read only because notes named them, so a flood of notes cannot grow the reading. */
export const MAX_HEARD_REPOS = 10;

/**
 * The saved list plus the repositories heard from notes (cleanup-gaps). The saved ones keep their place and their
 * source; a heard name is kept only when it is a plain `owner/name` that is not already there, up to a small cap.
 * Only names are used, so nothing a note says can change an address beyond the repository it points at.
 */
export function withHeardRepos(saved: readonly ReadRepo[], heard: readonly string[]): ReadRepo[] {
  const result = [...saved];
  let added = 0;
  for (const raw of heard) {
    if (added >= MAX_HEARD_REPOS) break;
    const repo = parseRepoName(raw);
    if (repo === undefined || result.some((r) => same(r.repo, repo))) continue;
    result.push({ repo, source: "notes" });
    added += 1;
  }
  return result;
}
