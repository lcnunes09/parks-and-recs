import { sha256File } from "./checksum.ts";
import type { UpdaterPorts } from "./ports.ts";
import {
  GitHubReleases,
  LocalHealthCheck,
  officeHome,
  SystemService,
  tarExtractor,
} from "./system-adapters.ts";
import { rollbackOffice, updateOffice } from "./update-office.ts";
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
const result =
  command === "update"
    ? await updateOffice(ports)
    : command === "rollback"
      ? await rollbackOffice(ports)
      : null;

if (result === null) {
  console.error("Usage: office-update <update|rollback>");
  process.exitCode = 2;
} else {
  const ok =
    ["up_to_date", "updated"].includes(result.status) ||
    (command === "rollback" && result.status === "rolled_back");
  process.exitCode = ok ? 0 : 1;
}
