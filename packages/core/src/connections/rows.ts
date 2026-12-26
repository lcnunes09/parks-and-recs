import type { CloudHearing } from "./cloud-hearing.ts";
import { guideBlock } from "../guide/block.ts";
import { GUIDE_VERSION } from "../guide/version.ts";
import { projectLabel, UNKNOWN_PROJECT } from "../state/project-label.ts";

export { STANDING_RULES } from "../guide/rules.ts";

/*
 * The Connections card's read model (connect-every-project): a pure function from what the office knows to the rows
 * the card shows. No file or network access, so every scenario is a plain test. Reasons and fixes come from closed
 * lists; nothing from outside is ever shown as free text except names the owner or her projects already use.
 */

/** The longest copy-this text the office window accepts for a fix; the copy with the library line must stay under it. */
export const MAX_FIX_TEXT_LENGTH = 6000;

/** The rules plus the guide's version line, ready to paste into a cloud project's own instructions. */
export const rulesToPaste = (libraryAddress?: string): string =>
  libraryAddress === undefined ? guideBlock() : `${guideBlock()}\nAgent library: ${libraryAddress}`;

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
  /**
   * For a cloud project: whether it still needs the rules block ("behind": its threads state no project name), has
   * it ("current": they do) or the office cannot tell ("unknown"). Never a state mark and never counted.
   */
  readonly rules?: "behind" | "current" | "unknown";
  /** The guide version the project's threads reported, when they did (match-project-name-and-titles). */
  readonly guideVersion?: number;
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
  /** The cloud projects whose threads state their own project name (they follow guide version 5). */
  readonly cloudProjectsStatingName?: readonly string[];
  /** The guide version each cloud project's threads reported, by project, when they reported one. */
  readonly cloudProjectGuideVersions?: Readonly<Record<string, number>>;
  /** The shared library address; its line is added to the copy for a cloud project. Left out: no line. */
  readonly libraryAddress?: string;
  /** The signed setup line to paste into a cloud environment, when there is one. */
  readonly setupLine?: string;
}

export interface Connections {
  /** What the office heard from cloud threads in the last hour (counts only); the office adds it to what it sends. */
  readonly hearing?: CloudHearing;
  readonly rows: readonly ConnectionRow[];
  /** The cloud projects that still need the rules block, by name (a plain list, never counted). */
  readonly rulesBehind: readonly string[];
  readonly notConnectedCount: number;
  readonly everythingConnected: boolean;
  readonly footnote: string;
  /**
   * Only while this computer's own look has not answered: "checking" until the first answer, "unreadable" when every
   * look so far failed. Absent once a look has answered, so "everything is connected" is never said before then.
   */
  readonly thisComputer?: "checking" | "unreadable";
}

const DAY = 86_400_000;

export const CONNECTIONS_FOOTNOTE =
  "Environments that were never named or heard from cannot be listed. Add one to have it checked.";

/** With a library address, the card's footnote tells the once-only paste instead (shared-agent-library). */
export const LIBRARY_FOOTNOTE =
  "Each cloud project pastes this once. After that, changes to your agents reach its threads on their own. Environments that were never named or heard from cannot be listed. Add one to have it checked.";

const SETUP_COMMAND: ConnectionFix = { where: "In Ubuntu", text: "npm run office:connect-claude" };

const NO_FOLDER_NOTE =
  "Start a thread in the app: if it shows in the office within a minute, nothing more is needed.";

/** What a cloud project's row says about its rules (a closed list, never text from outside). */
function rulesNote(rules: "behind" | "current" | "unknown"): string {
  switch (rules) {
    case "behind":
      return "Its threads state no project name, so this project still needs the rules.";
    case "current":
      return "Its threads state their project name, so the rules are in place.";
    case "unknown":
      return "The office cannot read this project's instructions, so it cannot tell whether the rules are already there.";
  }
}

/** "Rules version 7, current." or "Rules version 5, behind (current is 8).": only for a version a thread reported. */
function versionNote(version: number): string {
  return version >= GUIDE_VERSION
    ? `Rules version ${String(version)}, current.`
    : `Rules version ${String(version)}, behind (current is ${String(GUIDE_VERSION)}).`;
}

/** What the office can really know: threads that state a name follow the rules; the reserved project has none. */
function cloudRulesOf(project: string, stating: ReadonlySet<string>): "behind" | "current" | "unknown" {
  if (stating.has(project)) return "current";
  return project === UNKNOWN_PROJECT ? "behind" : "unknown";
}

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

  const stating = new Set(input.cloudProjectsStatingName ?? []);
  const rulesBehind: string[] = [];
  const versions = new Map(Object.entries(input.cloudProjectGuideVersions ?? {}));
  for (const project of input.cloudProjects) {
    const version = versions.get(project);
    const rules =
      version === undefined
        ? cloudRulesOf(project, stating)
        : version >= GUIDE_VERSION
          ? "current"
          : "behind";
    const label = projectLabel(project, {});
    if (rules === "behind") rulesBehind.push(label);
    rows.push({
      kind: "cloud-project",
      label,
      state: "connected",
      rules,
      ...(version !== undefined ? { guideVersion: version } : {}),
      ...(rules === "current" && input.libraryAddress === undefined
        ? {}
        : {
            fix: {
              where: "In this project's instructions (cloud threads do not read your personal file)",
              text: rulesToPaste(input.libraryAddress),
            },
          }),
      note: version === undefined ? rulesNote(rules) : versionNote(version),
    });
  }

  // "Not on your list" is news, not a fault: it is never counted, but it keeps the rows open so Add stays in reach.
  const notConnectedCount = rows.filter(
    (row) => row.state !== "connected" && row.state !== "not-on-list",
  ).length;
  return {
    rows,
    rulesBehind,
    notConnectedCount,
    everythingConnected: notConnectedCount === 0 && !rows.some((row) => row.state === "not-on-list"),
    footnote: input.libraryAddress === undefined ? CONNECTIONS_FOOTNOTE : LIBRARY_FOOTNOTE,
  };
}
