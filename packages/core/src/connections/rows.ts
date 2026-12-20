import type { CloudHearing } from "./cloud-hearing.ts";

/*
 * The Connections card's read model (connect-every-project): a pure function from what the office knows to the rows
 * the card shows. No file or network access, so every scenario is a plain test. Reasons and fixes come from closed
 * lists; nothing from outside is ever shown as free text except names the owner or her projects already use.
 */

/** The standing rules for sessions. The setup command writes them to the personal file; the card copies them for cloud projects. */
export const STANDING_RULES: readonly string[] = [
  "When you start a thread, begin its title with its role (for example `Builder: ...`) and put the two lines `Role: <role>` and `Feature: <topic or none>` at the very top of its instructions.",
  "After you open a pull request, subscribe to its check and review activity and wait for the event instead of polling.",
  "Report to the owner only once checks have passed on the current head and the pull request merges cleanly.",
  "If the owner says a pull request is already green, re-check at once and answer; never rely on an earlier status.",
  "Never ask the owner to check whether checks are green.",
  "For a project that has a build step: after a Builder finishes a build and before its pull request goes to the owner, start a Reviewer thread (`Role: Reviewer`) on that pull request, and tell the owner about it only after the review is done and its findings are fixed.",
  "For a project that has a build step: before each release, and after merges the owner will test by hand, start a QA tester thread (`Role: QA tester`) on the main branch. A quick fix still gets a Reviewer. Start these steps without being asked.",
];

/** The rules as plain lines, ready to paste into a cloud project's own instructions. */
export const rulesToPaste = (): string => STANDING_RULES.join("\n");

export type ConnectionReason =
  | "app-not-connected"
  | "never-reported"
  | "hooks-off-in-project"
  | "environment-never-heard"
  | "environment-silent"
  | "windows-no-folder";

/** The five states the card draws (each has its own shape as well as its own words). */
export type ConnectionState = "connected" | "not-connected" | "never-heard" | "silent" | "not-on-list";

export interface ConnectionFix {
  /** Where to run or paste it. */
  readonly where: string;
  readonly text: string;
}

export interface ConnectionRow {
  readonly kind: "computer-app" | "project" | "cloud-environment" | "cloud-project";
  readonly label: string;
  readonly state: ConnectionState;
  readonly reason?: ConnectionReason;
  readonly lastHeard?: number;
  readonly fix?: ConnectionFix;
  readonly note?: string;
  /** An environment seen reporting that is not on the list: the card offers "Add to my list". */
  readonly canAdd?: true;
}

export interface ConnectionInputs {
  readonly now: number;
  readonly silenceDays: number;
  /** Each Claude app on this computer and whether its hooks are in place. */
  readonly computerApps: readonly {
    readonly name: string;
    readonly connected: boolean;
    /** False when the app's own settings folder was not found: nothing can be written, so no command is offered. */
    readonly settingsFolderFound?: boolean;
  }[];
  /** Folder names and last-use times from the computer's own session records: nothing else. */
  readonly localProjects: readonly { readonly name: string; readonly lastUsed: number }[];
  readonly reportedProjects: readonly string[];
  readonly hooksOffProjects: readonly string[];
  readonly expectedEnvironments: readonly string[];
  readonly environmentLastHeard: Readonly<Record<string, number>>;
  /** Environments seen reporting. Those not in `expectedEnvironments` become "Not on your list"; the office never adds one itself. */
  readonly seenEnvironments?: readonly string[];
  /** Cloud projects the office has heard from. */
  readonly cloudProjects: readonly string[];
  /** The signed setup line to paste into a cloud environment, when there is one. */
  readonly setupLine?: string;
}

export interface Connections {
  /** What the office heard from cloud threads in the last hour (counts only); the office adds it to what it sends. */
  readonly hearing?: CloudHearing;
  readonly rows: readonly ConnectionRow[];
  readonly notConnectedCount: number;
  readonly everythingConnected: boolean;
  readonly footnote: string;
}

const DAY = 86_400_000;

export const CONNECTIONS_FOOTNOTE =
  "Environments that were never named or heard from cannot be listed. Add one to have it checked.";

const SETUP_COMMAND: ConnectionFix = { where: "In Ubuntu", text: "npm run office:connect-claude" };

const NO_FOLDER_NOTE =
  "Start a thread in the app: if it shows in the office within a minute, nothing more is needed.";

export function connectionRows(input: ConnectionInputs): Connections {
  const rows: ConnectionRow[] = [];

  for (const app of input.computerApps) {
    if (app.connected) {
      rows.push({ kind: "computer-app", label: app.name, state: "connected" });
    } else if (app.settingsFolderFound === false) {
      // Nothing can be written to a folder that was not found, so there is no command and no Copy.
      rows.push({
        kind: "computer-app",
        label: app.name,
        state: "not-connected",
        reason: "windows-no-folder",
        note: NO_FOLDER_NOTE,
      });
    } else {
      rows.push({
        kind: "computer-app",
        label: app.name,
        state: "not-connected",
        reason: "app-not-connected",
        fix: SETUP_COMMAND,
      });
    }
  }

  const reported = new Set(input.reportedProjects);
  const hooksOff = new Set(input.hooksOffProjects);
  for (const project of input.localProjects) {
    if (hooksOff.has(project.name)) {
      rows.push({
        kind: "project",
        label: project.name,
        state: "not-connected",
        reason: "hooks-off-in-project",
        lastHeard: project.lastUsed,
      });
    } else if (!reported.has(project.name)) {
      rows.push({
        kind: "project",
        label: project.name,
        state: "not-connected",
        reason: "never-reported",
        lastHeard: project.lastUsed,
        fix: SETUP_COMMAND,
      });
    }
  }

  const cloudFix: { fix?: ConnectionFix } =
    input.setupLine === undefined
      ? {}
      : { fix: { where: "In your cloud environment's setup script", text: input.setupLine } };
  // A Map, so an environment named "__proto__" cannot reach object internals.
  const heardAt = new Map(Object.entries(input.environmentLastHeard));
  for (const name of input.expectedEnvironments) {
    const heard = heardAt.get(name);
    if (heard === undefined) {
      rows.push({
        kind: "cloud-environment",
        label: name,
        state: "never-heard",
        reason: "environment-never-heard",
        ...cloudFix,
      });
    } else if (input.now - heard >= input.silenceDays * DAY) {
      rows.push({
        kind: "cloud-environment",
        label: name,
        state: "silent",
        reason: "environment-silent",
        lastHeard: heard,
        ...cloudFix,
      });
    } else {
      rows.push({ kind: "cloud-environment", label: name, state: "connected", lastHeard: heard });
    }
  }

  const named = new Set(input.expectedEnvironments);
  for (const name of input.seenEnvironments ?? []) {
    if (named.has(name)) continue;
    const heard = heardAt.get(name);
    rows.push({
      kind: "cloud-environment",
      label: name,
      state: "not-on-list",
      canAdd: true,
      ...(heard === undefined ? {} : { lastHeard: heard }),
    });
  }

  for (const name of input.cloudProjects) {
    rows.push({
      kind: "cloud-project",
      label: name,
      state: "connected",
      fix: {
        where: "In this project's instructions (cloud threads do not read your personal file)",
        text: rulesToPaste(),
      },
      note: "The office cannot see a cloud project's instructions, so it cannot tell whether the rules are already there.",
    });
  }

  // "Not on your list" is news, not a fault: it is never counted, but it keeps the rows open so Add stays in reach.
  const notConnectedCount = rows.filter(
    (row) => row.state !== "connected" && row.state !== "not-on-list",
  ).length;
  return {
    rows,
    notConnectedCount,
    everythingConnected: notConnectedCount === 0 && !rows.some((row) => row.state === "not-on-list"),
    footnote: CONNECTIONS_FOOTNOTE,
  };
}
