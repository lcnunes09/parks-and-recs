import { createHash } from "node:crypto";

/**
 * The cloud half of `parks-update` (one-step-update): put the relay online when its files changed, publish the
 * cloud reporter when it changed, and tell you when you have a line to paste.
 *
 * Like the release updater, it only decides and talks; every outside program (git, wrangler, the publish script, the
 * file that remembers what was done) comes in through a small interface, so tests use in-memory fakes.
 * Every step is its own function: a problem in one never stops the next, and never reaches the office update.
 */

/**
 * The stamp the relay is put online with, and then shows on its health check: a plain fingerprint of its files, so
 * the office can tell whether the relay online matches the code (automatic-updates). Nothing secret goes in it.
 */
export function buildStampOf(fingerprint: string): string {
  return createHash("sha256").update(fingerprint).digest("hex");
}

/** What this computer last did successfully. Never holds a secret. */
export interface CloudSyncState {
  /** The setup line last shown to be pasted (the stable line holds no secret: an address and a public key). */
  line?: string;
  /** When the cloud reporter was last published from this computer (ISO), so the office can tell "older" from "not known yet". */
  publishedAt?: string;
  /** Fingerprint of the relay files last put online. */
  relay?: string;
  /** Checksum of the cloud reporter last published. */
  reporter?: string;
}

export type CleanCheck = { ok: true } | { ok: false; why: string };

export interface SettingsPort {
  /** Whether office.env has the relay's address and this computer's key (a computer without them has no relay). */
  relayConfigured(): boolean;
}

export interface RepoPort {
  /** Whether this folder is on main with nothing unsaved in the files the relay and reporter are built from. */
  checkClean(): Promise<CleanCheck>;
  /** A value that changes exactly when the relay's files change. */
  relayFingerprint(): Promise<string>;
}

export interface RelayPort {
  isSignedIn(): Promise<boolean>;
  /** Puts the relay online stamped with `build`. Throws when the deploy fails. Its output is never shown. */
  deploy(build: string): Promise<void>;
}

/** An error whose message is plain, safe text written for the owner (never a stack trace or a service's own output). */
export class PlainReasonError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "PlainReasonError";
  }
}

export interface ReporterPort {
  /** Builds the reporter and returns its checksum. */
  build(): Promise<string>;
  /** Puts the built reporter on the relay and returns its checksum and the cloud setup line. Throws on failure. */
  publish(): Promise<{ hash: string; line: string }>;
}

export interface StatePort {
  read(): Promise<CloudSyncState>;
  write(state: CloudSyncState): Promise<void>;
}

export interface SyncCloudPorts {
  settings: SettingsPort;
  repo: RepoPort;
  relay: RelayPort;
  reporter: ReporterPort;
  state: StatePort;
  log(message: string): void;
  /** The clock, to record when the reporter was published. Left out, no time is recorded. */
  now?: () => Date;
}

async function relayStep(ports: SyncCloudPorts, state: CloudSyncState): Promise<CloudSyncState> {
  const fingerprint = await ports.repo.relayFingerprint();
  if (state.relay === fingerprint) {
    ports.log("Relay: already up to date.");
    return state;
  }
  if (!(await ports.relay.isSignedIn())) {
    ports.log(
      "Relay: not updated, because Cloudflare is not signed in on this computer. " +
        "Run this once: cd apps/relay && npx wrangler login. Then run: npm run office:sync-cloud",
    );
    return state;
  }
  try {
    await ports.relay.deploy(buildStampOf(fingerprint));
  } catch {
    // Cloudflare's own output can include account details, so it is never repeated here.
    ports.log("Relay: could not be put online. To see why, run: cd apps/relay && npx wrangler deploy");
    return state;
  }
  ports.log("Relay: put online.");
  const next = { ...state, relay: fingerprint };
  await ports.state.write(next);
  return next;
}

async function reporterStep(ports: SyncCloudPorts, state: CloudSyncState): Promise<void> {
  const built = await ports.reporter.build().catch(() => undefined);
  if (built === undefined) {
    ports.log("Cloud reporter: could not be built. To see why, run: npm run office:publish-reporter");
    return;
  }
  if (state.reporter === built) {
    ports.log("Cloud reporter: already published, nothing to paste into your cloud setup.");
    return;
  }
  const first = state.reporter === undefined;
  let published: { hash: string; line: string };
  try {
    published = await ports.reporter.publish();
  } catch (error) {
    ports.log("Cloud reporter: could not be published. To see why, run: npm run office:publish-reporter");
    if (error instanceof PlainReasonError) ports.log(`Reason: ${error.message}`);
    return;
  }
  await ports.state.write({
    ...state,
    reporter: published.hash,
    line: published.line,
    ...(ports.now !== undefined ? { publishedAt: ports.now().toISOString() } : {}),
  });
  if (state.line === published.line) {
    ports.log("Cloud reporter: published. Your cloud setup line is unchanged, so there is nothing to paste.");
    return;
  }
  ports.log(
    state.line !== undefined
      ? "Cloud reporter: published. Your cloud setup line CHANGED (a new key or relay address). Paste the new line " +
          "into your cloud environment's setup script (replace the old one), then start a new thread:"
      : first
        ? "Cloud reporter: published. This is your cloud setup line, and it never changes again when the reporter " +
          "does. If your cloud setup already shows this exact line, you have nothing to do:"
        : "Cloud reporter: published. Paste this line into your cloud environment's setup script one last time " +
          "(replace the old one), then start a new thread. After that it never changes again, and your older line " +
          "keeps working until then:",
  );
  ports.log(`\n  ${published.line}\n`);
}

/** Runs the relay step, then the reporter step. Never throws and never prints a key. */
export async function syncCloud(ports: SyncCloudPorts): Promise<void> {
  if (!ports.settings.relayConfigured()) return;
  const clean = await ports.repo.checkClean();
  if (!clean.ok) {
    ports.log(`Relay and cloud reporter: not updated, because ${clean.why}.`);
    return;
  }
  let state = await ports.state.read();
  state = await relayStep(ports, state);
  await reporterStep(ports, state);
}
