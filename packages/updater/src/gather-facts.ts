import { buildStampOf } from "./sync-cloud.ts";
import type { CloneState, UpdateFacts } from "./update-status.ts";

/*
 * Reading the facts the update status needs (automatic-updates, "What the office can know"). Each fact comes through
 * one small port, so a source that fails turns into "could not check" or "not known yet" and never into a guess,
 * and tests use plain fakes. Nothing here prints or stores a key: the only strings kept are fingerprints.
 */

export interface FactPorts {
  now(): Date;
  /** Whether this computer has a relay (office.env has its address and key). */
  relayConfigured(): boolean;
  git: {
    /** `git fetch` of main and tags. Rejects when GitHub cannot be reached. */
    fetch(): Promise<void>;
    behindCount(): Promise<number>;
    /** Merged changes since a release that touch files the office ships; undefined when the tag is unknown here. */
    unreleasedSince(tag: string): Promise<number | undefined>;
    relayFingerprint(): Promise<string>;
    checkClean(): Promise<CloneState>;
  };
  releases: { latestTag(): Promise<string>; runningTag(): Promise<string | null> };
  relay: {
    /** The build stamp on the relay's health check: a string, "unstamped" when it answers without one, or undefined when it does not answer. */
    health(): Promise<{ build: string | undefined } | undefined>;
    /** The signed note online now (its number and checksum), or undefined when none or unreachable. */
    currentNote(): Promise<{ n: number; sha256: string } | "none" | undefined>;
  };
  reporter: { builtChecksum(): Promise<string> };
  cloudflare: { isSignedIn(): Promise<boolean> };
  /** What cloud threads' own notes said, kept by the office as it reads the relay. Never a note's words. */
  cloudSeen: { read(): Promise<{ latestBuild?: number; at?: string; stableConfirmed: boolean }> };
  /** When the current reporter was published from this computer (ISO), or undefined. */
  publishedAt(): Promise<string | undefined>;
  setupLine(): Promise<string | undefined>;
  /** What other computers reported about themselves. */
  otherComputers(): Promise<UpdateFacts["otherComputers"]>;
  state(): Promise<{ autoOn: boolean; updating: boolean }>;
}

const orUndefined = async <T>(read: () => Promise<T>): Promise<T | undefined> => {
  try {
    return await read();
  } catch {
    return undefined;
  }
};

function cloudReporterOf(
  online: number | undefined,
  seen: { latestBuild?: number; at?: string },
  publishedAt: string | undefined,
): UpdateFacts["cloudReporter"] {
  if (online === undefined || seen.latestBuild === undefined) return "none";
  if (seen.latestBuild === online) return "current";
  // An older build only counts as "behind" when a thread reported it after the current reporter was published;
  // before that it is just the last news the office has, and the honest answer is "not known yet".
  const after =
    seen.at !== undefined && publishedAt !== undefined && Date.parse(seen.at) > Date.parse(publishedAt);
  return seen.latestBuild < online && after ? "older" : "none";
}

/** Gathers every fact once. Never throws; a source that fails sets `checkFailed` or leaves its fact unknown. */
export async function gatherFacts(ports: FactPorts): Promise<UpdateFacts> {
  const relayConfigured = ports.relayConfigured();
  const settings = await orUndefined(() => ports.state());
  const fetched = await orUndefined(async () => {
    await ports.git.fetch();
    return true;
  });
  const [codeBehind, latest, running, clone] = await Promise.all([
    fetched === undefined ? undefined : orUndefined(() => ports.git.behindCount()),
    orUndefined(() => ports.releases.latestTag()),
    orUndefined(() => ports.releases.runningTag()),
    orUndefined(() => ports.git.checkClean()),
  ]);
  const unreleased =
    latest === undefined || fetched === undefined
      ? undefined
      : await orUndefined(() => ports.git.unreleasedSince(latest));

  let relayBehind: boolean | undefined;
  let reporterBehind: boolean | undefined;
  let relayReachable = true;
  let onlineBuild: number | undefined;
  if (relayConfigured) {
    const [health, note, fingerprint, built] = await Promise.all([
      orUndefined(() => ports.relay.health()),
      orUndefined(() => ports.relay.currentNote()),
      orUndefined(() => ports.git.relayFingerprint()),
      orUndefined(() => ports.reporter.builtChecksum()),
    ]);
    relayReachable = health !== undefined && note !== undefined;
    if (health !== undefined && fingerprint !== undefined) {
      relayBehind = health.build !== buildStampOf(fingerprint);
    }
    if (note !== undefined && built !== undefined) {
      reporterBehind = note === "none" ? true : note.sha256 !== built;
      onlineBuild = note === "none" ? undefined : note.n;
    }
  }
  const signedIn =
    relayConfigured && relayBehind === true
      ? await orUndefined(() => ports.cloudflare.isSignedIn())
      : undefined;
  const seen = (await orUndefined(() => ports.cloudSeen.read())) ?? { stableConfirmed: false };
  const line = await orUndefined(() => ports.setupLine());

  return {
    checkedAt: ports.now().toISOString(),
    checkFailed: fetched === undefined || latest === undefined || !relayReachable || settings === undefined,
    updating: settings?.updating ?? false,
    autoOn: settings?.autoOn ?? false,
    relayConfigured,
    codeBehind,
    releaseBehind: latest === undefined || running === undefined ? undefined : latest !== running,
    unreleased,
    relayBehind,
    reporterBehind,
    cloudReporter: cloudReporterOf(onlineBuild, seen, await orUndefined(() => ports.publishedAt())),
    stableSetupConfirmed: seen.stableConfirmed,
    cloudflareSignedIn: signedIn,
    clone,
    ...(line !== undefined ? { cloudSetupLine: line } : {}),
    otherComputers: (await orUndefined(() => ports.otherComputers())) ?? [],
  };
}
