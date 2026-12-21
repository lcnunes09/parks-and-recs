import { InstallFileNotReady, NoReleasesError, type HealthAnswer, type UpdaterPorts } from "./ports.ts";

export type { UpdaterPorts } from "./ports.ts";

export type UpdateResult =
  | { status: "up_to_date"; version: string }
  | { status: "updated"; from: string | null; to: string }
  /** First install on this computer: the files are in place, but there is no background service to start yet. */
  | { status: "installed_not_running"; version: string }
  | { status: "checksum_mismatch"; version: string }
  | { status: "rolled_back"; from: string; to: string }
  /** Another office already holds the port, so the new version could not start (it stays the current one). */
  | { status: "port_taken"; version: string; answering: string }
  | { status: "failed"; version: string }
  /** The project this copy updates from has published no release yet (a new fork, for example). */
  | { status: "no_releases"; repo: string }
  /** The release is published but its install file is not attached (still building, or the build failed). */
  | { status: "install_file_not_ready"; version: string };

export type RestartResult =
  | { status: "restarted"; version: string | null }
  | { status: "port_taken"; version: string; answering: string }
  | { status: "not_installed" }
  | { status: "failed"; version: string | null };

export type RollbackResult =
  | { status: "rolled_back"; from: string; to: string }
  | { status: "nothing_to_roll_back_to" }
  | { status: "failed"; version: string };

/** How many versions stay on disk: the running one and the one before it. */
export const VERSIONS_TO_KEEP = 2;

async function switchTo(ports: UpdaterPorts, tag: string): Promise<HealthAnswer> {
  await ports.versions.activate(tag);
  await ports.service.restart();
  return ports.health.check(tag);
}

/** Says plainly that another office holds the port, and how to free it. Never guesses which window it is. */
function sayPortTaken(ports: UpdaterPorts, tag: string, answering: string): void {
  ports.log(
    `Another office (${answering}) is using the office's port, so ${tag} could not start and is not running yet. ` +
      "Stop that office: press Ctrl+C in the terminal running it, or run: fuser -k 4317/tcp " +
      "(use your OFFICE_PORT if you changed it). Then run: npm run office:restart",
  );
}

/** How many of the service's last lines are shown after a failed start. */
const START_LOG_LINES = 20;

/** Says what the service wrote while the new version tried to start, so a failed start is never silent. */
async function showStartLog(ports: UpdaterPorts): Promise<void> {
  if (ports.service.recentLog === undefined) return;
  const lines = await ports.service.recentLog().catch(() => undefined);
  if (lines === undefined) return;
  if (lines.length === 0) {
    ports.log("The office wrote nothing while it tried to start.");
    return;
  }
  ports.log("What the office said while it tried to start:");
  for (const line of lines.slice(-START_LOG_LINES)) ports.log(`  ${line}`);
}

/** Deletes every installed version except the running one and the one before it. */
async function pruneOldVersions(
  ports: UpdaterPorts,
  running: string,
  previous: string | null,
): Promise<void> {
  const keep = new Set([running, previous].filter((t): t is string => t !== null));
  for (const tag of await ports.versions.installed()) {
    if (!keep.has(tag)) {
      ports.log(`Removing old version ${tag}`);
      await ports.versions.remove(tag);
    }
  }
}

/** Says whether the install file is still being built or the build did not finish. Only the second names the workflow. */
function sayInstallFileNotReady(ports: UpdaterPorts, error: InstallFileNotReady): void {
  if (error.status === "building") {
    ports.log("The install file is still being built, try again in a few minutes.");
    ports.log("Nothing was changed.");
    return;
  }
  ports.log(`The build of the install file for ${error.tag} did not finish.`);
  ports.log("To fix it: open the Release workflow on GitHub, choose Re-run all jobs, wait a few minutes,");
  ports.log("then run parks-update again. Nothing was changed.");
}

/**
 * The "deploy" for a local app: download the latest release, verify it, install it next to the
 * running version, switch, restart and confirm health; switch back automatically if it is unhealthy.
 */
export async function updateOffice(ports: UpdaterPorts): Promise<UpdateResult> {
  const previous = await ports.versions.current();
  let latest: string;
  try {
    latest = await ports.releases.latestTag();
  } catch (error) {
    if (!(error instanceof NoReleasesError)) throw error;
    ports.log(`Your copy (${error.repo}) has no releases yet, so there is nothing to install.`);
    ports.log("To follow the original project's releases instead, run: npm run office:follow-original");
    ports.log("Or publish your own first release; the update will find it. Nothing was changed.");
    return { status: "no_releases", repo: error.repo };
  }
  if (latest === previous) {
    ports.log(`Already running the latest version, ${latest}.`);
    // Updating restarts only when there is something new, so a changed setting needs its own restart.
    ports.log("Changed office.env? Run npm run office:restart.");
    return { status: "up_to_date", version: latest };
  }

  ports.log(`Downloading ${latest}...`);
  let download;
  try {
    download = await ports.releases.download(latest);
  } catch (error) {
    if (!(error instanceof InstallFileNotReady)) throw error;
    sayInstallFileNotReady(ports, error);
    return { status: "install_file_not_ready", version: error.tag };
  }
  try {
    const actual = await ports.hasher.sha256(download.packagePath);
    if (actual !== download.expectedSha256) {
      ports.log(`The download of ${latest} does not match its checksum. Nothing was installed.`);
      return { status: "checksum_mismatch", version: latest };
    }
    await ports.versions.install(latest, download.packagePath);
  } finally {
    await download.cleanup();
  }

  if (!(await ports.service.isInstalled())) {
    await ports.versions.activate(latest);
    ports.log(
      `Installed ${latest}. The office is not set up to run in the background on this computer yet, ` +
        "so nothing was restarted. Run this once to start it: npm run office:install-service",
    );
    return { status: "installed_not_running", version: latest };
  }

  ports.log(`Starting ${latest}...`);
  const answer = await switchTo(ports, latest);
  if (answer.kind === "other") {
    // Going back would meet the same office on the port, so stay on the new version and say how to free it.
    sayPortTaken(ports, latest, answer.version);
    return { status: "port_taken", version: latest, answering: answer.version };
  }
  if (answer.kind === "healthy") {
    await pruneOldVersions(ports, latest, previous);
    ports.log(`Updated to ${latest}.`);
    return { status: "updated", from: previous, to: latest };
  }

  if (previous === null) {
    await showStartLog(ports);
    ports.log(`${latest} did not start correctly and there is no earlier version to go back to.`);
    return { status: "failed", version: latest };
  }

  // Before going back: restarting the service moves its log on to the older version.
  await showStartLog(ports);
  ports.log(`${latest} did not start correctly. Going back to ${previous}...`);
  await switchTo(ports, previous);
  await ports.versions.remove(latest);
  return { status: "rolled_back", from: latest, to: previous };
}

/** Switches to the version installed before the running one, on demand. */
export async function rollbackOffice(ports: UpdaterPorts): Promise<RollbackResult> {
  const running = await ports.versions.current();
  const earlier = (await ports.versions.installed()).filter((tag) => tag !== running);
  const target = earlier.at(-1);
  if (running === null || target === undefined) {
    ports.log("There is no earlier version to roll back to.");
    return { status: "nothing_to_roll_back_to" };
  }

  ports.log(`Rolling back from ${running} to ${target}...`);
  const answer = await switchTo(ports, target);
  if (answer.kind === "healthy") return { status: "rolled_back", from: running, to: target };
  if (answer.kind === "other") {
    sayPortTaken(ports, target, answer.version);
    return { status: "failed", version: target };
  }
  ports.log(`${target} did not start correctly either. Check the office logs.`);
  return { status: "failed", version: target };
}

/**
 * Restarts the background office as it is, for example after you change office.env (the office reads its
 * settings only when it starts), then checks that it came back healthy.
 */
export async function restartOffice(ports: UpdaterPorts): Promise<RestartResult> {
  const version = await ports.versions.current();
  if (!(await ports.service.isInstalled())) {
    ports.log(
      "The office is not set up to run in the background on this computer yet, so there is nothing to restart. " +
        "Run this once to start it: npm run office:install-service",
    );
    return { status: "not_installed" };
  }

  ports.log("Restarting the office...");
  await ports.service.restart();
  const named = version === null ? "" : ` (${version})`;
  const answer = await ports.health.check(version ?? "dev");
  if (answer.kind === "other" && version !== null) {
    sayPortTaken(ports, version, answer.version);
    return { status: "port_taken", version, answering: answer.version };
  }
  if (answer.kind !== "down") {
    ports.log(`The office is running again${named}.`);
    return { status: "restarted", version };
  }
  ports.log(`The office did not start correctly${named}. Check the office logs.`);
  return { status: "failed", version };
}
