/**
 * One line per pull request of a thread (spec: show-one-line-per-pull-request). Everything here is pure: the same
 * references, facts and statuses always give the same lines, so a thread row and a Board entry cannot disagree.
 */

import type { PullRequestFacts } from "./open-items.ts";
import type { PullRequestHealthStatus, PullRequestRecord, PullRequestUnreadReason } from "./pull-requests.ts";

/** How many pull requests a thread's note state remembers (the newest are kept). */
export const MAX_REMEMBERED_PULL_REQUESTS = 5;
/** How many lines a row shows under its title before the counted tail line takes the rest. */
export const MAX_LINES = 3;

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** The list after a thread reports one more pull request: no repeats, the newest last, at most five kept. */
export function rememberPullRequest(list: readonly string[], ref: string): string[] {
  const others = list.filter((r) => !same(r, ref));
  return [...others, ref].slice(-MAX_REMEMBERED_PULL_REQUESTS);
}

const numberOf = (ref: string): number => Number(ref.slice(ref.lastIndexOf("#") + 1));
const repoOf = (ref: string): string => ref.slice(0, ref.lastIndexOf("#"));

/** References with the newest (highest number) first; ties keep a stable order by repository. */
export function newestFirst(refs: readonly string[]): string[] {
  return [...refs].sort((a, b) => numberOf(b) - numberOf(a) || repoOf(a).localeCompare(repoOf(b)));
}

/** Branch names every repository has, which say nothing about which thread a pull request belongs to. */
const SHARED_BRANCHES: ReadonlySet<string> = new Set(["main", "master", "develop", "trunk"]);

/**
 * Every pull request on a thread's own branch, open and ended. Like the single-address rule it makes no guess for a
 * shared branch name, or when the branch has pull requests in more than one repository.
 */
export function pullRequestsOnBranch(branch: string, records: readonly PullRequestRecord[]): string[] {
  if (SHARED_BRANCHES.has(branch)) return [];
  const onBranch = records.filter((r) => r.branch === branch);
  if (new Set(onBranch.map((r) => r.repo.toLowerCase())).size > 1) return [];
  return onBranch.map((r) => `${r.repo}#${String(r.number)}`);
}

/** The pull requests a thread knows: those it reported, then those found on its branch; no repeats, newest first. */
export function knownPullRequests(reported: readonly string[], onBranch: readonly string[]): string[] {
  const out: string[] = [];
  for (const ref of [...reported, ...onBranch]) if (!out.some((r) => same(r, ref))) out.push(ref);
  return newestFirst(out);
}

/** One open pull request's line: its number, its status (when GitHub said one) and, if useful, its repository. */
export interface PullRequestLine {
  readonly ref: string;
  readonly number: number;
  /** The repository's own name (after the slash); the row shows it only when its lines span repositories. */
  readonly repoName: string;
  readonly status?: PullRequestHealthStatus;
  /** "Checks running" only: whole minutes its reading is behind, when that is more than 5. */
  readonly readMinutes?: number;
  /** Why an open pull request has no status (say-when-pr-checks-unread); never with a status. */
  readonly unread?: PullRequestUnreadReason;
}

export interface EndedLine {
  readonly ref: string;
  readonly number: number;
  readonly repoName: string;
  readonly kind: "merged" | "closed";
}

export interface PullRequestLines {
  /** Open (or not known) pull requests, newest first. */
  readonly open: readonly PullRequestLine[];
  /** Merged and closed ones, newest first; they carry no status. */
  readonly ended: readonly EndedLine[];
  readonly merged: number;
  readonly closed: number;
  /** The row's pull requests are in more than one repository, so each line names its own. */
  readonly spansRepos: boolean;
}

/**
 * Splits a thread's pull requests into open lines (newest first, each with its own status) and ended ones. A pull
 * request the office cannot tell about counts as open with no status.
 */
export function pullRequestLines(
  refs: readonly string[],
  facts: PullRequestFacts,
  health: ReadonlyMap<string, PullRequestHealthStatus>,
  /** How far behind a pull request's reading is, by lower-case key (only asked for "Checks running"). */
  behind: (key: string) => number | undefined = () => undefined,
  /** Why an open pull request has no status, by lower-case key; only asked when it really has none. */
  unread: (key: string) => PullRequestUnreadReason | undefined = () => undefined,
): PullRequestLines {
  const unique = knownPullRequests(refs, []);
  const open: PullRequestLine[] = [];
  const ended: EndedLine[] = [];
  for (const ref of unique) {
    const key = ref.toLowerCase();
    const state = facts.get(key)?.state;
    const base = { ref, number: numberOf(ref), repoName: repoOf(ref).slice(repoOf(ref).indexOf("/") + 1) };
    if (state === "merged" || state === "closed") {
      ended.push({ ...base, kind: state });
      continue;
    }
    const status = health.get(key);
    const minutes = status === "running" ? behind(key) : undefined;
    const reason = status === undefined ? unread(key) : undefined;
    open.push(
      status === undefined
        ? { ...base, ...(reason !== undefined ? { unread: reason } : {}) }
        : { ...base, status, ...(minutes !== undefined ? { readMinutes: minutes } : {}) },
    );
  }
  return {
    open,
    ended,
    merged: ended.filter((e) => e.kind === "merged").length,
    closed: ended.filter((e) => e.kind === "closed").length,
    spansRepos: new Set(unique.map((r) => repoOf(r).toLowerCase())).size > 1,
  };
}

export interface CappedLines {
  /** The open lines to draw. */
  readonly open: readonly PullRequestLine[];
  /** The quiet "N merged" line, when ended ones exist and the tail line is not standing in for them. */
  readonly folded?: { readonly merged: number; readonly closed: number };
  /** The counted tail line, "+N more open · N merged", when the cap cut lines. */
  readonly tail?: { readonly moreOpen: number; readonly merged: number; readonly closed: number };
}

/**
 * At most three lines under a title: open ones first, then the folded line. When that would be more, the last visible
 * line becomes a tail line that counts the rest; `all` (the owner opened the tail) shows every open line.
 */
export function capLines(lines: PullRequestLines, all: boolean): CappedLines {
  const hasEnded = lines.merged + lines.closed > 0;
  const folded = hasEnded ? { merged: lines.merged, closed: lines.closed } : undefined;
  const wanted = lines.open.length + (hasEnded ? 1 : 0);
  if (all || wanted <= MAX_LINES) {
    return { open: lines.open, ...(folded !== undefined ? { folded } : {}) };
  }
  const shown = MAX_LINES - 1;
  return {
    open: lines.open.slice(0, shown),
    tail: { moreOpen: lines.open.length - shown, merged: lines.merged, closed: lines.closed },
  };
}

/** Whether every pull request is known to have merged or closed. No pull requests, or an unknown one, is not "ended". */
export function allEnded(refs: readonly string[], facts: PullRequestFacts): boolean {
  if (refs.length === 0) return false;
  return refs.every((ref) => {
    const state = facts.get(ref.toLowerCase())?.state;
    return state === "merged" || state === "closed";
  });
}
