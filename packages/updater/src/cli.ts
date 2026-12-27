import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ClonePath, FileAutoState, StatusFile } from "./auto-files.ts";
import { realAutoPorts, realFactPorts } from "./auto-processes.ts";
import { autoUpdateRound } from "./auto-update.ts";
import { sha256File } from "./checksum.ts";
import { FileCloudState, GitRepo, OfficeEnvSettings } from "./cloud-adapters.ts";
import { ScriptReporter, Wrangler } from "./cloud-processes.ts";
import { ClaudeAgentLinks, fetchHelperFiles, FolderFiles } from "./helper-adapters.ts";
import { refreshHelpers } from "./refresh-helpers.ts";
import { addressLine } from "./office-address.ts";
import type { UpdaterPorts } from "./ports.ts";
import { GitHubReleases, localTime } from "./github-releases.ts";
import { autoUpdateMessage, runCheck } from "./run-check.ts";
import { gatherFacts } from "./gather-facts.ts";
import { updateRepoFor } from "./update-repo-source.ts";
import { followOriginalProject } from "./update-source-setting.ts";
import { LocalHealthCheck, officeHome, runGh, SystemService, tarExtractor } from "./system-adapters.ts";
import { missingShellCommandHintIn } from "./shell-hint.ts";
import { syncCloud, type SyncCloudPorts } from "./sync-cloud.ts";
import { updateEverything } from "./update-everything.ts";
import { restartOffice, rollbackOffice, updateOffice } from "./update-office.ts";
import { FileVersionStore } from "./version-store.ts";

const codeRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** Wires the real adapters together (the "composition root") and runs one command. */
function realPorts(): UpdaterPorts {
  const service = new SystemService();
  return {
    releases: new GitHubReleases(runGh, localTime, updateRepoFor(codeRoot)),
    hasher: { sha256: sha256File },
    versions: new FileVersionStore(officeHome(), tarExtractor),
    service,
    health: new LocalHealthCheck(undefined, undefined, () => service.hasFailed()),
    log: (message) => {
      console.log(message);
    },
  };
}

/**
 * Asks the connect command to put back hooks a settings reset removed. It acts only where the owner connected before,
 * prints at most one line, and never throws.
 */
function repairClaudeConnection(): Promise<void> {
  spawnSync(process.execPath, [resolve(codeRoot, "packages", "hooks", "src", "connect-cli.ts"), "repair"], {
    stdio: "inherit",
    timeout: 20_000,
  });
  return Promise.resolve();
}

/** The helper files for sessions on this computer, written again from the agent library (shared-agent-library). */
function refreshLocalHelpers(): Promise<void> {
  const generated = join(officeHome(), "agents");
  return refreshHelpers({
    library: {
      files: async () =>
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- the owner's own office folder
        fetchHelperFiles(await readFile(join(officeHome(), "office.env"), "utf8").catch(() => "")),
    },
    files: new FolderFiles(generated),
    links: new ClaudeAgentLinks(
      join(homedir(), ".claude", "agents"),
      generated,
      join(codeRoot, "team", "agents"),
    ),
    log: (message) => {
      console.log(message);
    },
  }).then(() => undefined);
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
    now: () => new Date(),
  };
}

const repoRoot = () => resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

const command = process.argv[2];
const ports = realPorts();
/** A failed step prints one plain line (for example GitHub's rate limit), not a stack trace. */
async function runCommand() {
  try {
    // `update` is the whole round: the release, the relay, the cloud reporter, then a restart when needed.
    if (command === "update") {
      // The running office lives in a release folder, so remember where this project folder is for its update checks.
      await new ClonePath(officeHome()).save(repoRoot()).catch(() => undefined);
      return await updateEverything({
        update: () => updateOffice(ports),
        repairConnection: () => repairClaudeConnection(),
        refreshHelpers: () => refreshLocalHelpers(),
        syncCloud: () => syncCloud(cloudPorts()),
        restart: () => restartOffice(ports),
        log: (message) => {
          ports.log(message);
        },
      });
    }
    // `check` looks for waiting updates and writes the status the office shows. With automatic updates on, and only
    // then, it also applies what is safe. `--restart-now` lets a waiting restart go ahead (never over an approval).
    if (command === "check") {
      const root = repoRoot();
      const facts = realFactPorts(root);
      const auto = realAutoPorts(root, cloudPorts(), facts);
      await runCheck(
        {
          facts: { gather: () => gatherFacts(facts) },
          state: new FileAutoState(officeHome()),
          status: new StatusFile(officeHome()),
          round: (options) => autoUpdateRound(auto, options),
        },
        { restartNow: process.argv.includes("--restart-now") },
      );
      // A computer without the parks-update command is told the one setup command, not left with "command not found".
      const hint = missingShellCommandHintIn(homedir());
      if (hint !== undefined) console.log(hint);
      return { status: "checked" as const };
    }
    // `auto-update on|off` is the switch for automatic updates on this computer. Off until you turn it on.
    if (command === "auto-update" && ["on", "off"].includes(process.argv[3] ?? "")) {
      const on = process.argv[3] === "on";
      const state = new FileAutoState(officeHome());
      // Turning it on again also forgets old failures, so a step that stopped gets a fresh start.
      await state.write({ on, failures: on ? {} : (await state.read()).failures });
      console.log(autoUpdateMessage(on));
      return { status: "checked" as const };
    }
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
  console.error(
    "Usage: office-update <update|rollback|restart|sync-cloud|follow-original|check|auto-update on|off>",
  );
  process.exitCode = 2;
} else {
  const ok =
    ["up_to_date", "updated", "installed_not_running", "restarted", "synced", "checked"].includes(
      result.status,
    ) ||
    (command === "rollback" && result.status === "rolled_back");
  process.exitCode = ok ? 0 : 1;
  // Last, so it is the line you see: where the office is. Never the key (only parks-open prints that).
  console.log(addressLine(process.env));
}
