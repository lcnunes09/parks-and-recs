import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import Database from "better-sqlite3";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { ApprovalLedger } from "./approval.ts";
import { GitHubApi } from "./github-api.ts";
import { GitHubRefusal } from "./github-port.ts";
import { InstallWatch } from "./install-watch.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { officeNetworkNote, realOfficeProbe } from "./office-network-note.ts";
import { ReleaseDoor } from "./release-door.ts";
import { Releases } from "./releases.ts";
import type { RosaSettings } from "./rosa-setup.ts";

/**
 * Rosa's door, desk and history on the real GitHub. The App's key is read from its file here and goes nowhere else.
 * No key file means no door (the office carries on without releases).
 */
export function openReleases(
  rosa: RosaSettings,
  dbPath: string,
  bus: EventBus<OfficeMessage>,
  now: () => number,
  fetchFn: typeof fetch = fetch,
  /** The version this computer runs, so a release it already runs reads "Installed". */
  installedVersion: () => string | null = () => null,
  /** This computer's own name, when the owner set one. */
  computerName?: string,
  /** Where a failed read is told to the terminal. */
  log?: (line: string) => void,
): Releases | undefined {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's own office.env
  if (!existsSync(rosa.keyFile)) return undefined;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's own office.env
  const privateKeyPem = readFileSync(rosa.keyFile, "utf8");
  // A failed read also tells the terminal how the office itself stands (name lookup, busy pauses), because a read
  // that times out only inside the long-running office points at the office, not at GitHub.
  const probe = log === undefined ? undefined : realOfficeProbe();
  const logWithOffice =
    log === undefined || probe === undefined
      ? undefined
      : (line: string): void => {
          void officeNetworkNote(probe).then((note) => {
            log(`${line} ${note}`);
          });
        };
  const ledger = new ApprovalLedger(now);
  const history = ReleaseHistory.open(new Database(dbPath), now);
  const github = new GitHubApi({ appId: rosa.appId, privateKeyPem, fetch: fetchFn, now });
  const door = new ReleaseDoor({
    github,
    ledger,
    history,
    allowList: rosa.repos,
    ...(logWithOffice === undefined ? {} : { log: logWithOffice }),
  });
  const desk = new ReleaseDesk({ door, ledger, newId: () => randomBytes(8).toString("hex"), now });
  // The install status only ever reads, and only the projects on Rosa's list.
  const installs = new InstallWatch({
    read: (repo, tag) =>
      rosa.repos.includes(repo)
        ? github.readInstallFiles(repo, tag)
        : Promise.reject(new GitHubRefusal("This project is not connected to Rosa.")),
    now,
    installedVersion,
    changed: () => {
      bus.publish({ kind: "releases_changed" });
    },
  });
  return new Releases({
    desk,
    history,
    bus,
    projects: rosa.repos,
    installs,
    now,
    ...(computerName === undefined ? {} : { computerName }),
  });
}
