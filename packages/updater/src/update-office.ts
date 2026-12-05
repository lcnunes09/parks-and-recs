import type { UpdaterPorts } from "./ports.ts";

export type { UpdaterPorts } from "./ports.ts";

export type UpdateResult =
  | { status: "up_to_date"; version: string }
  | { status: "updated"; from: string | null; to: string }
  /** First install on this computer: the files are in place, but there is no background service to start yet. */
  | { status: "installed_not_running"; version: string }
  | { status: "checksum_mismatch"; version: string }
  | { status: "rolled_back"; from: string; to: string }
  | { status: "failed"; version: string };

export type RestartResult =
  | { status: "restarted"; version: string | null }
  | { status: "not_installed" }
  | { status: "failed"; version: string | null };

export type RollbackResult =
  | { status: "rolled_back"; from: string; to: string }
  | { status: "nothing_to_roll_back_to" }
  | { status: "failed"; version: string };

/** How many versions stay on disk: the running one and the one before it. */
export const VERSIONS_TO_KEEP = 2;

async function switchTo(ports: UpdaterPorts, tag: string): Promise<boolean> {
  await ports.versions.activate(tag);
  await ports.service.restart();
  return ports.health.isHealthy();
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

/**
 * The "deploy" for a local app: download the latest release, verify it, install it next to the
 * running version, switch, restart and confirm health; switch back automatically if it is unhealthy.
 */
export async function updateOffice(ports: UpdaterPorts): Promise<UpdateResult> {
  const previous = await ports.versions.current();
  const latest = await ports.releases.latestTag();
  if (latest === previous) {
    ports.log(`Already running the latest version, ${latest}.`);
    // Updating restarts only when there is something new, so a changed setting needs its own restart.
    ports.log("Changed office.env? Run npm run office:restart.");
    return { status: "up_to_date", version: latest };
  }

  ports.log(`Downloading ${latest}...`);
  const download = await ports.releases.download(latest);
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
  if (await switchTo(ports, latest)) {
    await pruneOldVersions(ports, latest, previous);
    ports.log(`Updated to ${latest}.`);
    return { status: "updated", from: previous, to: latest };
  }

  if (previous === null) {
    ports.log(`${latest} did not start correctly and there is no earlier version to go back to.`);
    return { status: "failed", version: latest };
  }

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
  if (await switchTo(ports, target)) return { status: "rolled_back", from: running, to: target };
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
  if (await ports.health.isHealthy()) {
    ports.log(`The office is running again${named}.`);
    return { status: "restarted", version };
  }
  ports.log(`The office did not start correctly${named}. Check the office logs.`);
  return { status: "failed", version };
}
