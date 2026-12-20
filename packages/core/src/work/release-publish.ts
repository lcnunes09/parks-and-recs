/**
 * Which published release finishes which row (spec: finish-release-row-when-published).
 *
 * Pure: plain data in, a small map out, so the rules can be tested without a database or a clock. The data comes
 * from the release door's own record of what it published, written only after GitHub said yes.
 */

/** News from a thread this soon after a publish is part of finishing the release and does not bring the row back. */
export const RELEASE_GRACE_MS = 15 * 60 * 1000;

/** One release the door published: the repository, the version, when, and (when known) the thread that asked. */
export interface PublishRecord {
  /** "owner/name". */
  readonly repo: string;
  readonly version: string;
  /** When it was published, in milliseconds since the epoch. */
  readonly at: number;
  /** The asker's session id, when the card was opened because a thread asked. */
  readonly thread?: string;
  /** The address of the published release. */
  readonly link?: string;
}

/** A row sitting at the Ship step. */
export interface ShipRow {
  readonly key: string;
  /** The office's project name (the repository's name part, in whatever case the thread used). */
  readonly project: string;
  /** The sessions that worked on the row's Ship step. */
  readonly sessions: readonly string[];
  /** When the row's earliest Ship thread began, so a release from before it can never be its own. */
  readonly since: number;
}

/** A request that a thread made for another release, so the older publish no longer finishes its row. */
export interface NewerAsk {
  readonly thread: string;
  readonly at: number;
}

export interface ReleaseTie {
  readonly version: string;
  readonly at: number;
  readonly link?: string;
}

const projectOf = (repo: string): string => (repo.split("/")[1] ?? "").toLowerCase();

const tieOf = (record: PublishRecord): ReleaseTie => ({
  version: record.version,
  at: record.at,
  ...(record.link !== undefined ? { link: record.link } : {}),
});

/** The newest of a list of publishes (a tie goes to the later version text, so the answer never depends on order). */
const newest = (list: readonly PublishRecord[]): PublishRecord | undefined =>
  [...list].sort((a, b) => b.at - a.at || b.version.localeCompare(a.version))[0];

/**
 * Ties each publish to the row it finishes, by the rules of the spec:
 *  1. exact: the publish names the thread that asked, and the repository is the row's own;
 *  2. otherwise, a publish with no asker finishes a Ship row only when exactly one row in its project could be it;
 *  3. anything else is not tied, and nothing is guessed.
 * A newer ask from the same thread cancels the older publish for that row, so the work shows at home again.
 */
export function tiePublishes(
  rows: readonly ShipRow[],
  publishes: readonly PublishRecord[],
  asks: readonly NewerAsk[] = [],
): ReadonlyMap<string, ReleaseTie> {
  const tied = new Map<string, ReleaseTie>();
  const exact = new Set<string>();

  for (const row of rows) {
    const own = publishes.filter(
      (p) =>
        p.thread !== undefined &&
        row.sessions.includes(p.thread) &&
        projectOf(p.repo) === row.project.toLowerCase(),
    );
    const found = newest(own);
    if (found === undefined) continue;
    // A row the thread has already tied by its own publish is never offered to a publish with no asker.
    exact.add(row.key);
    const again = asks.some((a) => row.sessions.includes(a.thread) && a.at > found.at);
    if (!again) tied.set(row.key, tieOf(found));
  }

  const anonymous = publishes.filter((p) => p.thread === undefined);
  const projects = new Set(anonymous.map((p) => projectOf(p.repo)));
  for (const project of projects) {
    const open = rows.filter((r) => r.project.toLowerCase() === project && !exact.has(r.key));
    const only = open.length === 1 ? open[0] : undefined;
    if (only === undefined) continue;
    const found = newest(anonymous.filter((p) => projectOf(p.repo) === project && p.at >= only.since));
    if (found !== undefined) tied.set(only.key, tieOf(found));
  }
  return tied;
}
