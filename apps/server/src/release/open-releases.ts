import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import Database from "better-sqlite3";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { AddedProjects, releaseList } from "./added-projects.ts";
import { ApprovalLedger } from "./approval.ts";
import { ConnectFlow } from "./connect-flow.ts";
import { createMainLineRule } from "./main-line-rule.ts";
import { GitHubApi } from "./github-api.ts";
import { GitHubRefusal } from "./github-port.ts";
import { InstallWatch } from "./install-watch.ts";
import { ReleaseHistory } from "./history.ts";
import { ReleaseDesk } from "./release-desk.ts";
import { logWithOfficeNote, realOfficeProbe } from "./office-network-note.ts";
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
  /** The projects the office added to the list by itself. Left out, they are kept in memory only. */
  added: AddedProjects = new AddedProjects(undefined),
  /** Makes the main-line rule with the owner's own sign-in. Tests pass a pretend one. */
  makeRule: (repo: string) => ReturnType<typeof createMainLineRule> = (repo) => createMainLineRule(repo),
): Releases | undefined {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's own office.env
  if (!existsSync(rosa.keyFile)) return undefined;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's own office.env
  const privateKeyPem = readFileSync(rosa.keyFile, "utf8");
  // A failed read also tells the terminal how the office itself stands (name lookup, busy pauses), because a read
  // that times out only inside the long-running office points at the office, not at GitHub.
  const logWithOffice = log === undefined ? undefined : logWithOfficeNote(log, realOfficeProbe());
  const ledger = new ApprovalLedger(now);
  const history = ReleaseHistory.open(new Database(dbPath), now);
  const github = new GitHubApi({ appId: rosa.appId, privateKeyPem, fetch: fetchFn, now });
  // The settings line plus the projects the office added: read at each look, so no restart is needed.
  const list = releaseList(rosa.repos, added);
  const connect = new ConnectFlow({ github, added, list, makeRule, now });
  const door = new ReleaseDoor({
    github,
    ledger,
    history,
    allowList: list,
    ...(logWithOffice === undefined ? {} : { log: logWithOffice }),
  });
  const desk = new ReleaseDesk({ door, ledger, newId: () => randomBytes(8).toString("hex"), now });
  // The install status only ever reads, and only the projects on Rosa's list.
  const installs = new InstallWatch({
    read: (repo, tag) =>
      list.includes(repo)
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
    projects: list,
    connect,
    installs,
    now,
    ...(computerName === undefined ? {} : { computerName }),
  });
}
