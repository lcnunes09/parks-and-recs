/**
 * The ready-to-merge pill's logic as pure functions (spec: ready-to-merge-pill). The rule for "ready" lives in core
 * (`readyToMergePullRequests`, which reuses the row chip's `pullRequestHealth`); here are only the list that
 * remembers a merge for one refresh, the arrival check and the words. Nothing here reads or keeps a pull request's
 * title or text.
 */

import {
  pullRequestKey,
  readyToMergePullRequests,
  type PullRequestReading,
  type ReadyToMergeEntry,
} from "@parks-and-recs/core";

/** How many entries the list shows before "+N more". */
export const SHOWN_AT_FIRST = 4;

/** One entry of the list: a ready pull request, or one that was ready and has just been merged (shown once). */
export interface ReadyListEntry extends ReadyToMergeEntry {
  readonly merged: boolean;
}

/**
 * The next list, from the one before and the newest reading. Ready pull requests come first (newest first). A
 * pull request that was listed as ready and now reads merged is kept once, marked merged; one that was already
 * marked merged is dropped, as is anything that stopped being ready, was closed or is gone. A reading that cannot
 * be trusted (old or not connected) gives an empty list: the pill never shows last-known numbers.
 */
export function nextReadyList(
  previous: readonly ReadyListEntry[],
  reading: Pick<PullRequestReading, "status" | "records">,
): readonly ReadyListEntry[] {
  const ready = readyToMergePullRequests(reading).map((entry) => ({ ...entry, merged: false }));
  if (reading.status !== "connected") return [];
  const mergedNow = new Set(
    reading.records.filter((r) => r.state === "merged").map((r) => pullRequestKey(r)),
  );
  const justMerged = previous.filter((entry) => !entry.merged && mergedNow.has(entry.key));
  return [...ready, ...justMerged.map((entry) => ({ ...entry, merged: true }))];
}

/** How many are ready to merge (an entry that was just merged is not counted). */
export function readyCount(list: readonly ReadyListEntry[]): number {
  return list.filter((entry) => !entry.merged).length;
}

/** Whether a pull request newly became ready: never on the first reading (`before` undefined). */
export function hasNewArrival(
  before: ReadonlySet<string> | undefined,
  list: readonly ReadyListEntry[],
): boolean {
  if (before === undefined) return false;
  return list.some((entry) => !entry.merged && !before.has(entry.key));
}

/** "read 6 min ago": when the office last read GitHub (it does not know when the checks passed). */
export function readWords(checkedAt: number | undefined, now: number): string {
  if (checkedAt === undefined) return "read a moment ago";
  const minutes = Math.floor(Math.max(0, now - checkedAt) / 60_000);
  if (minutes < 1) return "read just now";
  if (minutes < 60) return `read ${String(minutes)} min ago`;
  return `read ${String(Math.floor(minutes / 60))} h ago`;
}

/** The pill's text: "3 ready to merge", "3 ready" on a phone; "Merged" while only a merged one remains. */
export function pillWords(count: number, phone: boolean): string {
  if (count <= 0) return "Merged";
  return phone ? `${String(count)} ready` : `${String(count)} ready to merge`;
}

const KEY = /^([\w.-]+)\/([\w.-]+)#(\d+)$/;

/**
 * The GitHub address of a pull request, built only from a key that matches `owner/repo#12`, so no stored text can
 * become a link to anywhere else. A key that does not match gives none.
 */
export function pullRequestUrl(key: string): string | undefined {
  const match = KEY.exec(key);
  const [, owner = "", repo = "", number = ""] = match ?? [];
  // ".." and "." match the pattern but are path steps, not names.
  if (match === null || /^\.+$/.test(owner) || /^\.+$/.test(repo)) return undefined;
  return `https://github.com/${owner}/${repo}/pull/${number}`;
}

/** What the list can say about the thread that owns a pull request: its title and the link that opens it. */
export interface ReadyOwner {
  readonly title: string;
  readonly thread?: string;
}

/**
 * Owning thread by "owner/repo#12", from the rows the panel already shows (open and archived). The office keeps no
 * pull request titles, so a pull request no thread claims, or whose thread reported no title, has no owner here and
 * the list says "Pull request N". The first row to claim a key wins.
 */
export function readyOwners(panel: {
  readonly groups: readonly { readonly rows: readonly OwnerRow[] }[];
  readonly archived: readonly { readonly row: OwnerRow }[];
}): ReadonlyMap<string, ReadyOwner> {
  const owners = new Map<string, ReadyOwner>();
  const rows = [...panel.groups.flatMap((g) => g.rows), ...panel.archived.map((a) => a.row)];
  for (const row of rows) {
    const key = row.links.pullRequest?.key;
    if (key === undefined || key === "" || row.titleMissing === true || owners.has(key)) continue;
    const thread = row.links.thread;
    owners.set(key, { title: row.title, ...(thread === undefined ? {} : { thread }) });
  }
  return owners;
}

interface OwnerRow {
  readonly title: string;
  readonly titleMissing?: true;
  readonly links: { readonly pullRequest?: { readonly key: string }; readonly thread?: string };
}
