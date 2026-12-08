import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256File } from "./checksum.ts";
import { FileCloudState, GitRepo, OfficeEnvSettings } from "./cloud-adapters.ts";
import { ScriptReporter, Wrangler } from "./cloud-processes.ts";
import { addressLine } from "./office-address.ts";
import type { UpdaterPorts } from "./ports.ts";
import { GitHubReleases, localTime } from "./github-releases.ts";
import { resolveUpdateRepo } from "./update-repo.ts";
import { followOriginalProject, readUpdateSetting } from "./update-source-setting.ts";
import { LocalHealthCheck, officeHome, runGh, SystemService, tarExtractor } from "./system-adapters.ts";
import { syncCloud, type SyncCloudPorts } from "./sync-cloud.ts";
import { updateEverything } from "./update-everything.ts";
import { restartOffice, rollbackOffice, updateOffice } from "./update-office.ts";
import { FileVersionStore } from "./version-store.ts";

const codeRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** The project to update from: the setting, else this copy's own `origin`, else the original (update-repo.ts). */
function updateRepo(): string {
  let originUrl: string | undefined;
  try {
    originUrl = execFileSync("git", ["remote", "get-url", "origin"], { cwd: codeRoot, encoding: "utf8" });
  } catch {
    originUrl = undefined; // not a git copy, such as a downloaded zip
  }
  const setting = readUpdateSetting(officeHome());
  return resolveUpdateRepo({
    ...(setting === undefined ? {} : { setting }),
    ...(originUrl === undefined ? {} : { originUrl }),
  });
}

/** Wires the real adapters together (the "composition root") and runs one command. */
function realPorts(): UpdaterPorts {
  return {
    releases: new GitHubReleases(runGh, localTime, updateRepo()),
    hasher: { sha256: sha256File },
    versions: new FileVersionStore(officeHome(), tarExtractor),
    service: new SystemService(),
    health: new LocalHealthCheck(),
    log: (message) => {
      console.log(message);
    },
  };
}

/** The relay and cloud reporter steps, wired to git, wrangler and the reporter scripts (one-step-update). */
function cloudPorts(): SyncCloudPorts {
  const root = codeRoot;
  return {
    settings: new OfficeEnvSettings(officeHome()),
    repo: new GitRepo(root),
    relay: new Wrangler(root),
    reporter: new ScriptReporter(root),
    state: new FileCloudState(officeHome()),
    log: (message) => {
      console.log(message);
    },
  };
}

const command = process.argv[2];
const ports = realPorts();
/** A failed step prints one plain line (for example GitHub's rate limit), not a stack trace. */
async function runCommand() {
  try {
    // `update` is the whole round: the release, the relay, the cloud reporter, then a restart when needed.
    if (command === "update")
      return await updateEverything({
        update: () => updateOffice(ports),
        syncCloud: () => syncCloud(cloudPorts()),
        restart: () => restartOffice(ports),
        log: (message) => {
          ports.log(message);
        },
      });
    // `sync-cloud` is only the relay and reporter steps, for example right after signing in to Cloudflare.
    if (command === "sync-cloud") {
      await syncCloud(cloudPorts());
      return { status: "synced" as const };
    }
    // `follow-original` makes this computer update from the original project's releases (for a copy with none).
    if (command === "follow-original") {
      await followOriginalProject(officeHome());
      console.log("This computer now follows the original project's releases. Run parks-update again.");
      return { status: "synced" as const };
    }
    return command === "rollback"
      ? await rollbackOffice(ports)
      : command === "restart"
        ? await restartOffice(ports)
        : null;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return { status: "failed" as const };
  }
}

const result = await runCommand();

if (result === null) {
  console.error("Usage: office-update <update|rollback|restart|sync-cloud|follow-original>");
  process.exitCode = 2;
} else {
  const ok =
    ["up_to_date", "updated", "installed_not_running", "restarted", "synced"].includes(result.status) ||
    (command === "rollback" && result.status === "rolled_back");
  process.exitCode = ok ? 0 : 1;
  // Last, so it is the line you see: where the office is. Never the key (only parks-open prints that).
  console.log(addressLine(process.env));
}
