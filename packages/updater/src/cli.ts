import { sha256File } from "./checksum.ts";
import { addressLine } from "./office-address.ts";
import type { UpdaterPorts } from "./ports.ts";
import { GitHubReleases } from "./github-releases.ts";
import { LocalHealthCheck, officeHome, SystemService, tarExtractor } from "./system-adapters.ts";
import { restartOffice, rollbackOffice, updateOffice } from "./update-office.ts";
import { FileVersionStore } from "./version-store.ts";

/** Wires the real adapters together (the "composition root") and runs one command. */
function realPorts(): UpdaterPorts {
  return {
    releases: new GitHubReleases(),
    hasher: { sha256: sha256File },
    versions: new FileVersionStore(officeHome(), tarExtractor),
    service: new SystemService(),
    health: new LocalHealthCheck(),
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
    return command === "update"
      ? await updateOffice(ports)
      : command === "rollback"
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
  console.error("Usage: office-update <update|rollback|restart>");
  process.exitCode = 2;
} else {
  const ok =
    ["up_to_date", "updated", "installed_not_running", "restarted"].includes(result.status) ||
    (command === "rollback" && result.status === "rolled_back");
  process.exitCode = ok ? 0 : 1;
  // Last, so it is the line you see: where the office is. Never the key (only parks-open prints that).
  console.log(addressLine(process.env));
}
