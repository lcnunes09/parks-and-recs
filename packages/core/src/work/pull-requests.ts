/**
 * What the office knows about pull requests (spec: read-pr-state-for-phases). Only the state is ever kept: no title,
 * text, author, comment or file, so nothing a pull request says can reach the office or steer it.
 */

import type { ReadRepoSource } from "./github-repos.ts";
import { MERGE_GRACE_MS } from "./open-items.ts";

export type PullRequestState = "draft" | "open" | "merged" | "closed";

/**
 * What the office reads about an open pull request beyond its state (show-pull-request-health): whether it merges
 * cleanly, and how its checks are doing. Never a check's name, log or reason.
 */
export interface PullRequestHealth {
  readonly merge: "clean" | "conflicts" | "unknown";
  readonly checks: "passing" | "failing" | "running" | "unreadable";
  /** When the reader last looked at this pull request (ms since the epoch); lets a running chip say how old it is. */
  readonly readAt?: number;
}

/** One pull request as the reader keeps it. `at` is when it was merged or closed (ms since the epoch), when known. */
export interface PullRequestRecord {
  readonly repo: string;
  readonly number: number;
  readonly branch: string;
  readonly state: PullRequestState;
  readonly at?: number;
  /** Only on open (not draft) pull requests the reader could look at. */
  readonly health?: PullRequestHealth;
  /** Why an open pull request has no usable status (say-when-pr-checks-unread); only on open, non-draft ones. */
  readonly unread?: PullRequestUnreadReason;
}

/** The six reasons a status is missing: a closed set of the office's own words, never text from GitHub. */
export type PullRequestUnreadReason =
  "repo-refused" | "checks-refused" | "read-failed" | "not-yet" | "not-reading" | "draft";

/** The one fixed sentence for each reason. */
export function unreadWords(reason: PullRequestUnreadReason): string {
  switch (reason) {
    case "repo-refused":
      return "The read token cannot see this repository.";
    case "checks-refused":
      return "The read token cannot read checks.";
    case "read-failed":
      return "Reading this pull request failed. The office will try again.";
    case "not-yet":
      return "Not read yet. It is next in line.";
    case "not-reading":
      return "The office is not reading GitHub right now.";
    case "draft":
      return "Draft: checks are not read.";
  }
}

const UNREAD_REASONS: readonly unknown[] = [
  "repo-refused",
  "checks-refused",
  "read-failed",
  "not-yet",
  "not-reading",
  "draft",
];
/** Whether a value that came over the wire is one of the six reasons. */
export function isUnreadReason(value: unknown): value is PullRequestUnreadReason {
  return UNREAD_REASONS.includes(value);
}

/**
 * Why an open pull request shows no status, or nothing when it has one (or is not open). A conflict is a status, so
 * it keeps its chip. A draft is always "draft"; otherwise a recorded reason wins, else it is worked out from the reading.
 */
export function pullRequestUnread(record: PullRequestRecord): PullRequestUnreadReason | undefined {
  if (record.state === "draft") return "draft";
  if (record.state !== "open" || pullRequestHealth(record) !== undefined) return undefined;
  if (record.unread !== undefined) return record.unread;
  if (record.health?.checks === "unreadable") return "checks-refused";
  return "not-yet";
}

/** The reason a pull request has no status, by lower-case "owner/repo#12", or nothing. */
export type UnreadLookup = (key: string) => PullRequestUnreadReason | undefined;

/**
 * Looks a reason up by key. A pull request of a repository the token cannot see has no record, so that repository's
 * own reading speaks for it. Without a usable reading every open pull request is "not reading"; with one, a missing
 * record is "not yet". A pull request that has a status, or has ended, has no reason.
 */
export function unreadLookup(
  reading: Pick<PullRequestReading, "status" | "records" | "repos">,
): UnreadLookup {
  const byKey = new Map(reading.records.map((r) => [pullRequestKey(r), r]));
  const refused = new Set(
    (reading.repos ?? []).filter((r) => r.state === "refused").map((r) => r.repo.toLowerCase()),
  );
  const unreachable = new Set(
    (reading.repos ?? []).filter((r) => r.state === "unreachable").map((r) => r.repo.toLowerCase()),
  );
  return (ref) => {
    const key = ref.toLowerCase();
    const record = byKey.get(key);
    if (record !== undefined) {
      const reason = pullRequestUnread(record);
      // A draft keeps its own sentence; a record from an untrusted reading says nothing about its checks.
      return reason === undefined || reason === "draft" || reading.status === "connected"
        ? reason
        : "not-reading";
    }
    const repoOf = key.slice(0, key.lastIndexOf("#"));
    if (refused.has(repoOf)) return "repo-refused";
    if (unreachable.has(repoOf)) return "read-failed";
    return reading.status === "connected" ? "not-yet" : "not-reading";
  };
}

/** How many open pull requests were not read, from a reading that can be trusted. */
export function unreadCount(reading: Pick<PullRequestReading, "status" | "records">): number {
  if (reading.status !== "connected") return 0;
  return reading.records.filter((r) => r.state === "open" && pullRequestUnread(r) !== undefined).length;
}

/** The one status a row may show: the first that applies, in this order. */
export type PullRequestHealthStatus = "conflicts" | "failing" | "running" | "ready";

/**
 * The status of one pull request, or none. Conflicts come first, then failing checks, then running checks (at least
 * one queued or in progress, no count), then ready (clean and passing). Checks that cannot be read or are not known
 * never produce "failing", "running" or "ready", and a draft,
 * merged or closed pull request has no status at all.
 */
export function pullRequestHealth(record: PullRequestRecord): PullRequestHealthStatus | undefined {
  const health = record.health;
  if (record.state !== "open" || health === undefined) return undefined;
  if (health.merge === "conflicts") return "conflicts";
  if (health.checks === "failing") return "failing";
  if (health.checks === "running") return "running";
  if (health.merge === "clean" && health.checks === "passing") return "ready";
  return undefined;
}

/**
 * Statuses by "owner/repo#12", from a reading that can be trusted. An old or not-connected reading gives none, so a
 * stale "Ready to merge" can never show.
 */
export function healthByPullRequest(
  reading: Pick<PullRequestReading, "status" | "records">,
): ReadonlyMap<string, PullRequestHealthStatus> {
  const out = new Map<string, PullRequestHealthStatus>();
  if (reading.status !== "connected") return out;
  for (const record of reading.records) {
    const status = pullRequestHealth(record);
    if (status !== undefined) out.set(pullRequestKey(record), status);
  }
  return out;
}

/** One pull request counted in the ready-to-merge pill: its key, repository and number, nothing a pull request says. */
export interface ReadyToMergeEntry {
  readonly key: string;
  readonly repo: string;
  readonly number: number;
}

/**
 * The pull requests that are ready to merge (ready-to-merge-pill): exactly those `pullRequestHealth` calls "ready",
 * so the pill and the row chips share one rule and cannot disagree. An old or not-connected reading gives none
 * (it fails closed: a missing pill never means nothing is ready). Newest pull request (highest number) first,
 * because the reader keeps no per-record reading time.
 */
export function readyToMergePullRequests(
  reading: Pick<PullRequestReading, "status" | "records">,
): readonly ReadyToMergeEntry[] {
  if (reading.status !== "connected") return [];
  return reading.records
    .filter((record) => pullRequestHealth(record) === "ready")
    .map((record) => ({ key: pullRequestKey(record), repo: record.repo, number: record.number }))
    .sort((a, b) => b.number - a.number);
}

/** A reading counts as "behind" once it is older than this; "Checks running" then says how old it is. */
export const READ_BEHIND_MS = 5 * 60_000;

/**
 * When a "Checks running" pull request was last looked at, by key, from a reading that can be trusted. Only running
 * ones are listed: no other status shows its age.
 */
export function healthReadAtByPullRequest(
  reading: Pick<PullRequestReading, "status" | "records">,
): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  if (reading.status !== "connected") return out;
  for (const record of reading.records) {
    const readAt = record.health?.readAt;
    if (readAt !== undefined && pullRequestHealth(record) === "running")
      out.set(pullRequestKey(record), readAt);
  }
  return out;
}

/** Whole minutes a reading is behind, only when that is more than 5 minutes; otherwise nothing to say. */
export function minutesBehind(readAt: number | undefined, now: number): number | undefined {
  if (readAt === undefined || now - readAt <= READ_BEHIND_MS) return undefined;
  return Math.floor((now - readAt) / 60_000);
}

/**
 * The read-only port the server's GitHub reader fills. Core never imports the reader (dependency inversion), so
 * tests use a fake that returns canned records.
 */
export interface PullRequestSource {
  list(repo: string): Promise<readonly PullRequestRecord[]>;
  /**
   * One pull request on its own, for a pull request that fell out of the newest ones `list` returns
   * (clear-stale-rows). Read-only, the same five fields. Undefined when GitHub does not say (not found, refused,
   * not a pull request): that is "no claim", never a guess, and it never means the token is bad.
   */
  get?(repo: string, number: number): Promise<PullRequestRecord | undefined>;
  /**
   * A pass reads every repository once. Within one, the cap on detail reads is one budget shared across repositories
   * (newest open pull request first within each). Optional: a source without passes treats each `list` as its own pass.
   */
  beginPass?(): void;
  endPass?(): void;
}

/** Whether the office can read GitHub right now: not set up, reading fine, or the last good answer has gone stale. */
export type PullRequestStatus = "connected" | "not_connected" | "old";

/**
 * How reading one repository went: not tried yet (or not possible), read fine, GitHub said the token cannot see it,
 * or GitHub could not be reached for it three times in a row (marked on its own; the other repositories go on).
 */
export type RepoReadState = "not-yet" | "read" | "refused" | "unreachable";

/** One repository the office is set to read, where it came from, and how reading it went. */
export interface RepoReading {
  readonly repo: string;
  readonly source: ReadRepoSource;
  readonly state: RepoReadState;
}

/** What windows are told: the records and how far to trust them, and which repositories are read (or not). */
export interface PullRequestReading {
  readonly status: PullRequestStatus;
  readonly records: readonly PullRequestRecord[];
  readonly repos?: readonly RepoReading[];
  /** Whether a read token is set on this computer (never the token itself). */
  readonly hasToken?: boolean;
  /** Repositories found in the folders you keep projects in (names only) that are not read yet. */
  readonly found?: readonly string[];
  /** When the office last finished a read (ms since the epoch); absent until it has read once. */
  readonly checkedAt?: number;
  /** Repositories where the token cannot read checks, so only conflicts can show there (names only). */
  readonly checksUnreadable?: readonly string[];
  /** Why it is not reading fine, when it is not; absent when all is well. */
  readonly problem?: PullRequestProblem;
}

/** Why reading is not working: no token, no repositories, the token cannot see them, or GitHub did not answer. */
export type PullRequestProblem = "no-token" | "no-repos" | "refused" | "unreachable";

/**
 * The "owner/repo#12" name a thread's note carries for the pull request it opened, in lower case: GitHub treats
 * `Me/Library` and `me/library` as one repository, so the office must too (look a note's name up with this).
 */
export function pullRequestKey(record: Pick<PullRequestRecord, "repo" | "number">): string {
  return `${record.repo}#${String(record.number)}`.toLowerCase();
}

/** The state of one pull request as the Archive rule reads it; a draft is still open. */
export interface PullRequestFactOf {
  readonly state: "open" | "merged" | "closed";
  readonly at?: number;
}

/** Facts keyed by "owner/repo#12". A pull request that is absent is one the office could not tell about. */
export function pullRequestFactsOf(records: readonly PullRequestRecord[]): Map<string, PullRequestFactOf> {
  const facts = new Map<string, PullRequestFactOf>();
  for (const r of records) {
    facts.set(pullRequestKey(r), {
      state: r.state === "draft" ? "open" : r.state,
      ...(r.at !== undefined ? { at: r.at } : {}),
    });
  }
  return facts;
}

/** The pull requests the owner has merged: a merge is the approval of the step that opened it. Closed approves nothing. */
export function mergedPullRequests(records: readonly PullRequestRecord[]): ReadonlySet<string> {
  return new Set(records.filter((r) => r.state === "merged").map(pullRequestKey));
}

/** Branch names every repository has, which say nothing about which thread a pull request belongs to. */
const SHARED_BRANCHES: ReadonlySet<string> = new Set(["main", "master", "develop", "trunk"]);

/**
 * The pull request a thread opened when its notes never named one (the badge relies on a note, and a pull request
 * opened by another tool, or by a command that printed only its number, sends none). The thread's own branch is the
 * link: the newest open pull request on it wins, else the newest ended one. It makes no guess for a shared branch
 * name such as main, or when the branch has pull requests in more than one repository.
 */
export function pullRequestOnBranch(
  branch: string,
  records: readonly PullRequestRecord[],
): string | undefined {
  if (SHARED_BRANCHES.has(branch)) return undefined;
  const onBranch = records.filter((r) => r.branch === branch);
  if (onBranch.length === 0 || new Set(onBranch.map((r) => r.repo.toLowerCase())).size > 1) return undefined;
  const newest = (list: readonly PullRequestRecord[]) => list.reduce((a, b) => (b.number > a.number ? b : a));
  const open = onBranch.filter((r) => r.state === "open" || r.state === "draft");
  const pick = newest(open.length > 0 ? open : onBranch);
  return `${pick.repo}#${String(pick.number)}`;
}

/**
 * The pull request a thread's row shows (cleanup-gaps). A note names the pull request its thread opened last, but a
 * thread can have several on its branch, and the office may not have heard of the newest. So, among the noted one
 * and the others on the thread's branch in the same repository, the newest open one wins. Only when all of them
 * are merged or closed does an ended one show, and then the newest. With no records or no branch, the noted one is shown as it is;
 * with no noted one, the branch alone decides (see `pullRequestOnBranch`).
 */
export function pullRequestToShow(
  noted: string | undefined,
  branch: string | undefined,
  records: readonly PullRequestRecord[],
): string | undefined {
  if (noted === undefined) return branch === undefined ? undefined : pullRequestOnBranch(branch, records);
  if (branch === undefined || records.length === 0) return noted;
  const at = noted.lastIndexOf("#");
  if (at < 0) return noted;
  const repo = noted.slice(0, at).toLowerCase();
  const number = Number(noted.slice(at + 1));
  const sameRepo = records.filter((r) => r.repo.toLowerCase() === repo);
  const candidates = sameRepo.filter((r) => r.branch === branch || r.number === number);
  const newest = (list: readonly PullRequestRecord[]) => list.reduce((a, b) => (b.number > a.number ? b : a));
  const open = candidates.filter((r) => r.state === "open" || r.state === "draft");
  const pick = open.length > 0 ? newest(open) : candidates.length > 0 ? newest(candidates) : undefined;
  return pick === undefined ? noted : `${pick.repo}#${String(pick.number)}`;
}

/**
 * The moment each thread's work was over, for seating (free-seat-when-turn-ends): its pull request was merged or
 * closed and it sent no news well after that (a closing note inside the grace is the thread wrapping up). Keyed by
 * session id. A pull request the office could not tell about gives nothing, so a seat is never freed on a guess.
 */
export function seatClosuresOf(
  sessions: Iterable<{
    readonly sessionId: string;
    readonly pullRequest?: string;
    readonly lastEventAt: number;
  }>,
  records: readonly PullRequestRecord[],
): Map<string, number> {
  const closures = new Map<string, number>();
  if (records.length === 0) return closures;
  const facts = pullRequestFactsOf(records);
  for (const session of sessions) {
    const fact = session.pullRequest === undefined ? undefined : facts.get(session.pullRequest.toLowerCase());
    if (fact === undefined || fact.state === "open" || fact.at === undefined) continue;
    if (session.lastEventAt > fact.at + MERGE_GRACE_MS) continue;
    closures.set(session.sessionId, fact.at);
  }
  return closures;
}
