import { closeSync, existsSync, openSync, readdirSync, readSync, statSync } from "node:fs";

/*
 * What this computer can say about its own connection (connect-every-project): is each Claude app wired to the office,
 * which project folders have the computer's own session records, and which of those switched their hooks off.
 *
 * Privacy, by construction: the disk is reached only through `ScanFiles`. Session folders are only listed and their
 * time of last use read; nothing inside them is ever opened. The only files read are the settings files of the
 * apps and of a project's own `.claude` folder, and from a project's only the one setting that switches hooks off.
 */

/** The tag every hook entry the office adds ends with (the same word the connect command writes). */
export const REPORTER_TAG = "parks-and-recs-reporter";

/** Session folders used within this many days are looked at; older ones are history, not a missing connection. */
export const RECENT_DAYS = 14;
/** The card is a short list: no more than this many folders are shown. */
export const MAX_FOLDERS = 30;

const DAY = 86_400_000;
const MAX_SETTINGS_BYTES = 256 * 1024;

export interface ScanFiles {
  /** A settings file's text, or undefined when there is none (or it is far too big to be one). */
  readText(path: string): string | undefined;
  /** The names in a folder, or undefined when it cannot be listed. */
  listDir(path: string): readonly string[] | undefined;
  /** When a folder was last changed, in milliseconds. */
  modifiedMs(path: string): number | undefined;
  isDirectory(path: string): boolean;
}

export interface ComputerApp {
  readonly name: string;
  readonly connected: boolean;
  readonly settingsFolderFound?: boolean;
}

export interface ComputerScan {
  readonly computerApps: readonly ComputerApp[];
  readonly localProjects: readonly { readonly name: string; readonly lastUsed: number }[];
  readonly hooksOffProjects: readonly string[];
}

const objectOrNothing = (text: string | undefined): Record<string, unknown> | undefined => {
  if (text === undefined) return undefined;
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
};

/** Whether a Claude settings file holds a hook the office added: a command whose last word is the office's tag. */
export function hasReporterHooks(settingsText: string | undefined): boolean {
  const hooks = objectOrNothing(settingsText)?.hooks;
  if (typeof hooks !== "object" || hooks === null) return false;
  for (const groups of Object.values(hooks as Record<string, unknown>)) {
    if (!Array.isArray(groups)) continue;
    for (const group of groups as { hooks?: unknown }[]) {
      if (!Array.isArray(group.hooks)) continue;
      for (const handler of group.hooks as { command?: unknown }[]) {
        if (
          typeof handler.command === "string" &&
          handler.command.trimEnd().split(/\s+/).at(-1) === REPORTER_TAG
        )
          return true;
      }
    }
  }
  return false;
}

/** A session folder's name without the home folder's part: "dev-hub-site" from "-home-me-dev-hub-site". */
export function folderLabel(encoded: string, encodedHome: string): string {
  const rest = encoded.startsWith(`${encodedHome}-`) ? encoded.slice(encodedHome.length + 1) : encoded;
  return rest.replace(/^-+/, "");
}

/**
 * The real folder a session folder's name stands for ("/" became "-", so a name's dashes are ambiguous): the first
 * way of reading the name in which every step is a folder that exists. Undefined when none is.
 */
export function decodeFolder(files: ScanFiles, encoded: string): string | undefined {
  const parts = encoded.split("-").filter((part) => part !== "");
  const walk = (base: string, from: number): string | undefined => {
    for (let end = from + 1; end <= parts.length; end += 1) {
      const next = `${base}/${parts.slice(from, end).join("-")}`;
      if (!files.isDirectory(next)) continue;
      if (end === parts.length) return next;
      const deeper = walk(next, end);
      if (deeper !== undefined) return deeper;
    }
    return undefined;
  };
  return parts.length === 0 ? undefined : walk("", 0);
}

/** Whether a project's own settings switch every hook off (the one setting read; nothing else is kept). */
function hooksSwitchedOff(files: ScanFiles, projectDir: string): boolean {
  return ["settings.json", "settings.local.json"].some(
    (name) => objectOrNothing(files.readText(`${projectDir}/.claude/${name}`))?.disableAllHooks === true,
  );
}

/** Windows settings folders reachable from Ubuntu on Windows: `/mnt/c/Users/<name>/.claude`. */
function windowsFolders(files: ScanFiles): string[] {
  return (files.listDir("/mnt/c/Users") ?? [])
    .map((user) => `/mnt/c/Users/${user}/.claude`)
    .filter((folder) => files.isDirectory(folder));
}

export interface ScanInput {
  readonly files: ScanFiles;
  readonly home: string;
  readonly env: NodeJS.ProcessEnv;
  readonly now: number;
  /** The projects the office has heard from, by the names they report under. */
  readonly reportedProjects: readonly string[];
}

export function scanComputer(input: ScanInput): ComputerScan {
  const { files, home, env, now } = input;
  const config = env.CLAUDE_CONFIG_DIR ?? `${home}/.claude`;

  const apps: ComputerApp[] = [
    {
      name: "Claude in the terminal",
      connected: hasReporterHooks(files.readText(`${config}/settings.json`)),
    },
  ];
  if (env.WSL_DISTRO_NAME !== undefined) {
    const folders = windowsFolders(files);
    if (folders.length === 0) {
      apps.push({ name: "Claude desktop app (Windows)", connected: false, settingsFolderFound: false });
    } else if (folders.some((folder) => hasReporterHooks(files.readText(`${folder}/settings.json`)))) {
      apps.push({ name: "Claude desktop app (Windows)", connected: true });
    }
    // A Windows folder that is found but not yet connected waits for the Windows connect step (no command to offer yet).
  }

  const encodedHome = home.replaceAll("/", "-");
  const reported = [...input.reportedProjects].sort((a, b) => b.length - a.length);
  const root = `${config}/projects`;
  const folders = (files.listDir(root) ?? [])
    .map((name) => ({ name, used: files.modifiedMs(`${root}/${name}`) }))
    .filter(
      (f): f is { name: string; used: number } => f.used !== undefined && now - f.used < RECENT_DAYS * DAY,
    )
    .sort((a, b) => b.used - a.used)
    .slice(0, MAX_FOLDERS);

  const localProjects: { name: string; lastUsed: number }[] = [];
  const hooksOff: string[] = [];
  for (const folder of folders) {
    const match = reported.find((name) => folder.name === `-${name}` || folder.name.endsWith(`-${name}`));
    const name = match ?? folderLabel(folder.name, encodedHome);
    localProjects.push({ name, lastUsed: folder.used });
    const real = decodeFolder(files, folder.name);
    if (real !== undefined && hooksSwitchedOff(files, real)) hooksOff.push(name);
  }
  return { computerApps: apps, localProjects, hooksOffProjects: hooksOff };
}

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are this computer's own Claude folders (and the project folders named by its session records). */

/** The real disk: lists folders, reads their times, and reads only small settings files. */
export const REAL_SCAN_FILES: ScanFiles = {
  readText: (path) => {
    try {
      if (statSync(path).size > MAX_SETTINGS_BYTES) return undefined;
      const fd = openSync(path, "r");
      try {
        const buffer = Buffer.alloc(MAX_SETTINGS_BYTES);
        return buffer.subarray(0, readSync(fd, buffer, 0, MAX_SETTINGS_BYTES, 0)).toString("utf8");
      } finally {
        closeSync(fd);
      }
    } catch {
      return undefined;
    }
  },
  listDir: (path) => {
    try {
      return readdirSync(path);
    } catch {
      return undefined;
    }
  },
  modifiedMs: (path) => {
    try {
      return statSync(path).mtimeMs;
    } catch {
      return undefined;
    }
  },
  isDirectory: (path) => existsSync(path) && statSync(path).isDirectory(),
};
