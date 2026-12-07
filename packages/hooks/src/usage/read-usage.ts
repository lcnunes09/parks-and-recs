import { createHash } from "node:crypto";
import { isModelId, type ModelUsage } from "@parks-and-recs/core";
import { EMPTY_TALLY, tallyLines, type Tally } from "./tally-log.ts";

/**
 * Reads a session log's token totals (show-work-tokens), quickly enough for a hook: it remembers how far it read
 * last time (a small notes file per log) and reads only what was added since. The notes hold numbers and answer
 * ids only. If the notes are missing or damaged it simply reads from the start: the totals are the same, it only
 * takes longer.
 */

/** The disk, passed in so tests need no real files (Dependency Inversion). */
export interface UsageFiles {
  /** The real path after following links; throws when the file is missing. */
  readonly realPath: (path: string) => string;
  readonly size: (path: string) => number;
  readonly read: (path: string, start: number, length: number) => Buffer;
  readonly readCache: (path: string) => string;
  readonly writeCache: (path: string, text: string, mode: number) => void;
}

export interface UsageOptions {
  readonly files: UsageFiles;
  /** The folders Claude Code keeps logs in (real paths). A log anywhere else is never read. */
  readonly logRoots: readonly string[];
  /** Where the notes files live: the office's own folder. */
  readonly cacheDir: string;
  /** The most bytes to read in one run, so a hook stays quick on a huge first read. */
  readonly maxRead: number;
}

export interface UsageTarget {
  readonly path: string;
  readonly sessionId: string;
  /** "main" for the session's own log, or the helper's id. */
  readonly part: string;
  readonly main: boolean;
}

/** 16 MB: a few hundred milliseconds of reading at worst. */
export const MAX_READ_BYTES = 16 * 1024 * 1024;
const NEWLINE = 0x0a;

interface Notes extends Tally {
  readonly offset: number;
}

/** A log's token totals so far, and the model that wrote its latest answer. */
export interface UsageReading {
  readonly models: Readonly<Record<string, ModelUsage>>;
  readonly latest?: string;
}

/** Only a log file inside one of Claude Code's log folders, after following links. */
function safeLogPath(path: string, options: UsageOptions): string | undefined {
  if (!path.startsWith("/") || !path.endsWith(".jsonl")) return undefined;
  const real = options.files.realPath(path);
  return options.logRoots.some((root) => real.startsWith(`${root}/`)) && real.endsWith(".jsonl")
    ? real
    : undefined;
}

const isCount = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** The notes file's contents, or nothing when it is missing or not in the expected shape. */
function readNotes(path: string, files: UsageFiles): Notes | undefined {
  try {
    const raw = JSON.parse(files.readCache(path)) as Partial<Notes>;
    const models = raw.models ?? {};
    const shapeOk =
      isCount(raw.offset) &&
      Array.isArray(raw.seen) &&
      raw.seen.every((id) => typeof id === "string") &&
      (raw.latest === undefined || (typeof raw.latest === "string" && isModelId(raw.latest))) &&
      typeof models === "object" &&
      Object.values(models).every(
        (m) => isCount(m.input) && isCount(m.cacheWrite) && isCount(m.cacheRead) && isCount(m.output),
      );
    return shapeOk ? (raw as Notes) : undefined;
  } catch {
    return undefined;
  }
}

/** The log's token totals so far, per model, and its latest answer's model; nothing when there is no readable log or no answer yet. */
export function readUsage(target: UsageTarget, options: UsageOptions): UsageReading | undefined {
  let log: string | undefined;
  try {
    log = safeLogPath(target.path, options);
  } catch {
    return undefined;
  }
  if (log === undefined) return undefined;
  const { files } = options;
  const key = createHash("sha256")
    .update(`${target.sessionId}\0${target.part}\0${log}`)
    .digest("hex")
    .slice(0, 32);
  const notesPath = `${options.cacheDir}/${key}.json`;

  try {
    const size = files.size(log);
    const kept = readNotes(notesPath, files);
    // A log that got shorter is a new log: count it from the start.
    const notes = kept !== undefined && kept.offset <= size ? kept : { ...EMPTY_TALLY, offset: 0 };
    const chunk = files.read(log, notes.offset, Math.min(size - notes.offset, options.maxRead));
    // Count whole lines only; a line still being written waits for the next run.
    const end = chunk.lastIndexOf(NEWLINE) + 1;
    const tally = tallyLines(chunk.subarray(0, end).toString("utf8"), target, notes);
    const next: Notes = {
      offset: notes.offset + end,
      models: tally.models,
      seen: tally.seen,
      ...(tally.latest !== undefined ? { latest: tally.latest } : {}),
    };
    try {
      files.writeCache(notesPath, JSON.stringify(next), 0o600);
    } catch {
      // No notes this time: the next run reads from the start and gets the same totals.
    }
    return Object.keys(tally.models).length > 0
      ? { models: tally.models, ...(tally.latest !== undefined ? { latest: tally.latest } : {}) }
      : undefined;
  } catch {
    return undefined;
  }
}
