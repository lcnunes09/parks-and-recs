import { REPLY_GRACE_MS, STALE_ANSWER_MS, WAIT_FOR_OWNER_MS } from "../state/work-states.ts";
import type { FeatureView, LoneRow } from "./features.ts";
import { RELEASE_GRACE_MS } from "./release-publish.ts";

/**
 * What still needs the owner, in one place (spec: clear-stale-approvals). The panel, the header count, the tab
 * number, the lantern and the N key all read `openItems`, so they cannot disagree about what is open.
 *
 * Nothing is stored and nothing is changed: archiving is worked out from the facts every time. A thread that speaks
 * again simply stops matching the rules and shows at home, with no extra code.
 */

/** How long an ask may go without news before it moves to the Archive. Tune it here only. */
export const ARCHIVE_AFTER_MS = WAIT_FOR_OWNER_MS;

export { STALE_ANSWER_MS };

/**
 * A note this soon after a pull request ended is the thread closing up (answering the merge notice), not new work,
 * so it does not bring the row home. Same length as the grace after a release is published.
 */
export const MERGE_GRACE_MS = RELEASE_GRACE_MS;

/** What the office knows about a pull request, as GitHub reports it: only its state (never title or text). */
export interface PullRequestFact {
  readonly state: "open" | "merged" | "closed";
  /** When it was merged or closed (milliseconds since the epoch), when known. */
  readonly at?: number;
}

/** Facts keyed by "owner/repo#12". Absent means the office could not tell, and then it makes no claim. */
export type PullRequestFacts = ReadonlyMap<string, PullRequestFact>;

/**
 * Why work left the home list: its pull request ended, its release was published, or it went quiet while asking or
 * waiting.
 */
export type ArchiveReason = "merged" | "closed" | "published" | "quiet";

/** The few facts the rules need about one piece of work. Plain data, so any list can be turned into candidates. */
export interface OpenCandidate {
  readonly key: string;
  /** It asks something or waits for approval. Work that is just going on is never archived. */
  readonly waiting: boolean;
  /**
   * It shows as quiet: nothing is going on and nothing is asked. Quiet time never archives it, but its pull request
   * being merged or closed does (a finished piece of work must not stay at home just because it asks nothing).
   */
  readonly idle?: boolean;
  /**
   * It asks the owner something (a question, an approval or a permission prompt). Such a row keeps the long quiet
   * period. `false` marks a row that only has an answer or is quiet; absent is treated as asking, so an unsure row is
   * never rushed (clear-stale-rows).
   */
  readonly needsOwner?: boolean;
  /** True when the row holds a plain finished reply (no question, no open PR): uses `REPLY_GRACE_MS` (2 min). */
  readonly answered?: boolean;
  /** When its thread last sent news, in milliseconds since the epoch; absent when never heard. */
  readonly lastNewsAt?: number;
  /** The pull request it opened ("owner/repo#12"). */
  readonly pullRequest?: string;
  /**
   * Every pull request the office knows for it. It settles only when all of them have ended; one open or unknown
   * pull request keeps it at home (show-one-line-per-pull-request). Absent: only `pullRequest` counts, as before.
   */
  readonly pullRequests?: readonly string[];
  /** When the release it asked for was published, in milliseconds since the epoch (finish-release-row-when-published). */
  readonly publishedAt?: number;
}

export interface Archived<T extends OpenCandidate> {
  readonly item: T;
  readonly reason: ArchiveReason;
  /** For "quiet": how long the quiet period was, in milliseconds, so the Archive can say it. */
  readonly after?: number;
  /** When it moved to the Archive, for "archived 2 h ago". */
  readonly at: number;
}

/** The pull request that ended the work: the last to end, once every known one has merged or closed; else none. */
function endOf(item: OpenCandidate, facts: PullRequestFacts): PullRequestFact | undefined {
  const refs = item.pullRequests ?? (item.pullRequest === undefined ? [] : [item.pullRequest]);
  let last: PullRequestFact | undefined;
  for (const ref of refs) {
    const fact = facts.get(ref.toLowerCase());
    if (fact === undefined || fact.state === "open") return undefined;
    if (last === undefined || (fact.at ?? 0) >= (last.at ?? 0)) last = fact;
  }
  return last;
}

/** True when any pull request linked to the row is explicitly known to be open. */
function hasOpenPullRequest(item: OpenCandidate, facts: PullRequestFacts): boolean {
  const refs = item.pullRequests ?? (item.pullRequest === undefined ? [] : [item.pullRequest]);
  return refs.some((ref) => facts.get(ref.toLowerCase())?.state === "open");
}

/** Whether, and why, one piece of work belongs in the Archive right now. Undefined means it stays at home. */
export function archiveReasonOf(
  item: OpenCandidate,
  now: number,
  facts: PullRequestFacts,
): { readonly reason: ArchiveReason; readonly at: number; readonly after?: number } | undefined {
  // Work that is going on is still alive, whatever its pull request says: a merged thread may start again.
  if (!item.waiting && item.idle !== true && item.publishedAt === undefined) return undefined;

  const pr = endOf(item, facts);
  // News well after the merge or close means the thread is working on something new, so it is home again. A closing
  // note inside the grace does not.
  const newer =
    pr?.at !== undefined && item.lastNewsAt !== undefined && item.lastNewsAt > pr.at + MERGE_GRACE_MS;
  if (pr !== undefined && pr.state !== "open" && !newer) {
    return { reason: pr.state, at: pr.at ?? now };
  }
  // A published release is the real reason, so it wins over going quiet. Closing remarks from the thread within the
  // grace window are part of finishing the release; later news means new work.
  if (item.publishedAt !== undefined) {
    const again = item.lastNewsAt !== undefined && item.lastNewsAt > item.publishedAt + RELEASE_GRACE_MS;
    if (!again) return { reason: "published", at: item.publishedAt };
  }
  // A row with any open linked pull request stays visible regardless of reply or waiting quiet timers.
  if (hasOpenPullRequest(item, facts)) return undefined;
  // Quiet time: a row with a pull request keeps the long period and, when it only sits quiet, is settled by the pull
  // request alone. A row with none and nothing to ask the owner leaves sooner (clear-stale-rows).
  const hasPullRequest = (item.pullRequests?.length ?? 0) > 0 || item.pullRequest !== undefined;
  if (!item.waiting && (item.idle !== true || hasPullRequest)) return undefined;
  const period =
    !hasPullRequest && item.needsOwner === false
      ? item.answered === true
        ? REPLY_GRACE_MS
        : STALE_ANSWER_MS
      : ARCHIVE_AFTER_MS;
  if (item.lastNewsAt !== undefined && now - item.lastNewsAt >= period) {
    return { reason: "quiet", at: item.lastNewsAt + period, after: period };
  }
  return undefined;
}

/** Splits work into what is open at home and what is archived. Order is kept. */
export function openItems<T extends OpenCandidate>(
  items: readonly T[],
  now: number,
  facts: PullRequestFacts,
): { readonly open: T[]; readonly archived: Archived<T>[] } {
  const open: T[] = [];
  const archived: Archived<T>[] = [];
  for (const item of items) {
    const found = archiveReasonOf(item, now, facts);
    if (found === undefined) open.push(item);
    else archived.push({ item, ...found });
  }
  return { open, archived };
}

/** A feature waits when its finished step needs approval or its own thread asks something. */
export function featureCandidate(feature: FeatureView): OpenCandidate {
  const waiting = feature.waiting !== undefined || feature.live?.state === "blocked";
  const step = feature.steps.find((s) => s.stage === feature.waiting);
  const pullRequest = step?.pullRequest ?? step?.branchPullRequest ?? feature.pullRequest;
  return {
    key: `feature:${feature.project}/${feature.name}`,
    waiting,
    lastNewsAt: Math.max(feature.lastSeenAt, feature.live?.lastEventAt ?? 0),
    ...(feature.published !== undefined ? { publishedAt: feature.published.at } : {}),
    ...(pullRequest !== undefined ? { pullRequest } : {}),
    ...(feature.pullRequests !== undefined && feature.pullRequests.length > 0
      ? { pullRequests: feature.pullRequests }
      : {}),
  };
}

/** A thread with no feature waits only when it asks something; one with no role chosen is a normal thread. */
export function loneCandidate(row: LoneRow): OpenCandidate {
  return {
    key: `thread:${row.sessionId}`,
    waiting: row.waiting !== undefined,
    ...(row.live !== undefined ? { lastNewsAt: row.live.lastEventAt } : {}),
    ...(row.pullRequest !== undefined ? { pullRequest: row.pullRequest } : {}),
    ...(row.pullRequests !== undefined && row.pullRequests.length > 0
      ? { pullRequests: row.pullRequests }
      : {}),
  };
}
