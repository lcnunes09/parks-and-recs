/*
 * The small files the automatic update keeps in the office folder (automatic-updates). Each holds plain facts only:
 * switches, counts, times, fingerprints and fixed phrases. Never a key, a token or an account detail, and each one
 * is read defensively: a missing or damaged file means "start over", never a crash.
 */
/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside the owner's own office folder */
/* eslint-disable security/detect-object-injection -- the keys are the four named steps, never outside input */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { FRESH_STATE, pruneHistory, type AutoState, type HistoryEntry, type Step } from "./auto-update.ts";
import type { UpdateStatus } from "./update-status.ts";

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return undefined;
  }
}

/** Writes beside, then renames, so a reader never sees half a file. */
async function writeJson(folder: string, name: string, value: unknown): Promise<void> {
  await mkdir(folder, { recursive: true });
  const file = join(folder, name);
  await writeFile(`${file}.tmp`, `${JSON.stringify(value)}\n`);
  await rename(`${file}.tmp`, file);
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const STEPS: readonly Step[] = ["bring_in_changes", "install_dependencies", "relay_and_reporter", "release"];

/** `auto-update.json`: the switch (off until you turn it on), failures counted, and a restart that is waiting. */
export class FileAutoState {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  async read(): Promise<AutoState> {
    const value = await readJson(join(this.folder, "auto-update.json"));
    if (!isObject(value)) return FRESH_STATE;
    const failures: Partial<Record<Step, { count: number; nextAt?: string }>> = {};
    if (isObject(value.failures)) {
      for (const step of STEPS) {
        const one = value.failures[step];
        if (isObject(one) && typeof one.count === "number" && Number.isInteger(one.count) && one.count > 0) {
          failures[step] = {
            count: one.count,
            ...(typeof one.nextAt === "string" && !Number.isNaN(Date.parse(one.nextAt))
              ? { nextAt: one.nextAt }
              : {}),
          };
        }
      }
    }
    const waiting = value.restartWaitingSince;
    return {
      on: value.on === true,
      failures,
      ...(typeof waiting === "string" && !Number.isNaN(Date.parse(waiting))
        ? { restartWaitingSince: waiting }
        : {}),
    };
  }

  write(state: AutoState): Promise<void> {
    return writeJson(this.folder, "auto-update.json", state);
  }
}

/** `update-history.json`: what was applied, when, on which computer and with what result, for the last 30 days. */
export class FileHistory {
  private readonly folder: string;
  private readonly now: () => number;

  constructor(folder: string, now: () => number) {
    this.folder = folder;
    this.now = now;
  }

  async read(): Promise<HistoryEntry[]> {
    const value = await readJson(join(this.folder, "update-history.json"));
    return Array.isArray(value) ? pruneHistory(value as HistoryEntry[], this.now()) : [];
  }

  async append(entry: HistoryEntry): Promise<void> {
    await writeJson(
      this.folder,
      "update-history.json",
      pruneHistory([entry, ...(await this.read())], this.now()),
    );
  }
}

/** `update-status.json`: the last status, for the office to show without running anything. */
export class StatusFile {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  write(status: UpdateStatus): Promise<void> {
    return writeJson(this.folder, "update-status.json", status);
  }
}

/** `clone-path.json`: where this computer's project folder is, because the running office lives in a release folder. */
export class ClonePath {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  save(path: string): Promise<void> {
    return writeJson(this.folder, "clone-path.json", { path });
  }

  async read(): Promise<string | undefined> {
    const value = await readJson(join(this.folder, "clone-path.json"));
    return isObject(value) && typeof value.path === "string" ? value.path : undefined;
  }
}

export interface CloudSeen {
  latestBuild?: number;
  at?: string;
  stableConfirmed: boolean;
}

/**
 * `cloud-seen.json`: what cloud threads' notes said about their reporter. The office writes it as it reads the relay;
 * the updater reads it. Only a small number, a time and a yes/no.
 */
export class CloudSeenFile {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  async read(): Promise<CloudSeen> {
    const value = await readJson(join(this.folder, "cloud-seen.json"));
    if (!isObject(value)) return { stableConfirmed: false };
    return {
      stableConfirmed: value.stableConfirmed === true,
      ...(typeof value.latestBuild === "number" &&
      Number.isInteger(value.latestBuild) &&
      value.latestBuild >= 0
        ? { latestBuild: value.latestBuild }
        : {}),
      ...(typeof value.at === "string" && !Number.isNaN(Date.parse(value.at)) ? { at: value.at } : {}),
    };
  }

  /** Remembers a cloud note's build number. `stableConfirmed` never goes back to false once it was true. */
  async record(build: number, at: string): Promise<void> {
    await writeJson(this.folder, "cloud-seen.json", { latestBuild: build, at, stableConfirmed: true });
  }
}
