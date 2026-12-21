import { RELEASE_VERSION } from "./release-request.ts";

/** One release the office's own record shows was published. */
export interface PublishedVersion {
  readonly repo: string;
  readonly version: string;
}

/** The three numbers of a plain version such as v0.18.0, or nothing when the tag is in another style. */
function parts(version: string): readonly [number, number, number] | undefined {
  if (!RELEASE_VERSION.test(version)) return undefined;
  const [major, minor, patch] = version.slice(1).split(".").map(Number);
  return major === undefined || minor === undefined || patch === undefined
    ? undefined
    : [major, minor, patch];
}

/** Negative when `a` is older than `b`, zero when equal, positive when newer. */
function compare(a: readonly number[], b: readonly number[]): number {
  const [aMajor = 0, aMinor = 0, aPatch = 0] = a;
  const [bMajor = 0, bMinor = 0, bPatch = 0] = b;
  return aMajor - bMajor || aMinor - bMinor || aPatch - bPatch;
}

/** The newest plain version the record shows for a project. Tags in another style are never "newest". */
export function latestPublished(published: readonly PublishedVersion[], repo: string): string | undefined {
  let best: { version: string; numbers: readonly number[] } | undefined;
  for (const row of published) {
    if (row.repo !== repo) continue;
    const numbers = parts(row.version);
    if (numbers === undefined) continue;
    if (best === undefined || compare(numbers, best.numbers) > 0) best = { version: row.version, numbers };
  }
  return best?.version;
}

/**
 * Whether a version is out already: the record shows it was published in that project, or it is not newer than that
 * project's latest. Compared inside one project only. A version that cannot be compared is settled only by the record.
 */
export function isSettled(published: readonly PublishedVersion[], repo: string, version: string): boolean {
  if (published.some((row) => row.repo === repo && row.version === version)) return true;
  const numbers = parts(version);
  const latest = latestPublished(published, repo);
  const latestNumbers = latest === undefined ? undefined : parts(latest);
  return numbers !== undefined && latestNumbers !== undefined && compare(numbers, latestNumbers) <= 0;
}
