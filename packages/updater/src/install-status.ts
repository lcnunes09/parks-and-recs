/**
 * Decides whether a published release can be installed yet. One rule, two readers: the office (to show the
 * status) and `parks-update` (to say what is going on), so the words can never disagree.
 *
 * Pure on purpose: no I/O and no clock of its own, `now` is passed in. That keeps it trivial to test.
 */

/** A release's attached file as GitHub lists it. `state` is "uploaded" once the whole file arrived. */
export interface ReleaseAsset {
  readonly name: string;
  readonly state: string;
}

export type InstallStatus = "installed" | "ready" | "building" | "missing";

/** The build is stopped by GitHub well before this, so a release with no files after 20 minutes failed. */
export const BUILD_LIMIT_MS = 20 * 60 * 1000;

export interface InstallStatusInput {
  readonly tag: string;
  /** When GitHub says the release was published; null when unknown. */
  readonly publishedAt: Date | null;
  readonly assets: readonly ReleaseAsset[];
  readonly now: Date;
  /** The version this computer runs, or null when unknown. */
  readonly installedVersion: string | null;
}

/** The two files a release needs: the install file and its checksum. */
export const installFileNames = (tag: string): readonly [string, string] => [
  `parks-and-recs-${tag}.tgz`,
  `parks-and-recs-${tag}.tgz.sha256`,
];

export function installStatus(input: InstallStatusInput): InstallStatus {
  if (input.installedVersion === input.tag) return "installed";

  const ready = installFileNames(input.tag).every((name) =>
    input.assets.some((asset) => asset.name === name && asset.state === "uploaded"),
  );
  if (ready) return "ready";

  // Unknown or odd times fail safe: keep saying "building" rather than claiming a failure.
  if (input.publishedAt === null) return "building";
  const age = input.now.getTime() - input.publishedAt.getTime();
  return age >= BUILD_LIMIT_MS ? "missing" : "building";
}
