import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { plainTitle } from "./first-lines.ts";
import { logFileOf } from "./first-message.ts";

/*
 * Reads the name a session's own log records for its thread (show-real-thread-titles): the app names a thread after
 * its first turn and a person can rename it, so the name often reaches the log later than the first prompt.
 * Only the title leaves: the caller sends nothing else of the log.
 */

/** How much of each end of a log is looked at. */
const BYTES_LOOKED_AT = 256 * 1024;

/** The name in one log entry, and whether a person chose it (`custom-title`) or the app made it up (`ai-title`). */
function nameOf(entry: unknown): { readonly title: string; readonly chosen: boolean } | undefined {
  if (typeof entry !== "object" || entry === null || !("type" in entry)) return undefined;
  if (entry.type === "custom-title" && "customTitle" in entry) {
    const title = plainTitle(entry.customTitle);
    return title === undefined ? undefined : { title, chosen: true };
  }
  if (entry.type === "ai-title" && "aiTitle" in entry) {
    const title = plainTitle(entry.aiTitle);
    return title === undefined ? undefined : { title, chosen: false };
  }
  return undefined;
}

/** The thread's name in a log's text: the newest name a person chose, else the newest one the app made up. */
export function titleOfLog(log: string): string | undefined {
  let chosen: string | undefined;
  let madeUp: string | undefined;
  for (const line of log.split(/\r?\n/)) {
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const name = nameOf(entry);
    if (name === undefined) continue;
    if (name.chosen) chosen = name.title;
    else madeUp = name.title;
  }
  return chosen ?? madeUp;
}

/**
 * The thread's name from the session log the hook's payload points to, reading only the start and the end of the
 * file. A path that is not a log inside the Claude folder under `home`, and any trouble reading, give nothing.
 */
export function readLogTitle(transcriptPath: unknown, home: string): string | undefined {
  const file = logFileOf(transcriptPath, home);
  if (file === undefined) return undefined;
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- checked above: a log inside the Claude folder
    const descriptor = openSync(file, "r");
    try {
      const size = fstatSync(descriptor).size;
      const chunk = (at: number): string => {
        const buffer = Buffer.alloc(Math.min(BYTES_LOOKED_AT, size - at));
        const read = readSync(descriptor, buffer, 0, buffer.length, at);
        return buffer.toString("utf8", 0, read);
      };
      const start = chunk(0);
      // The end comes last, so a newer name wins; its first line may be cut and then simply does not parse.
      const end = size > BYTES_LOOKED_AT ? chunk(Math.max(BYTES_LOOKED_AT, size - BYTES_LOOKED_AT)) : "";
      return titleOfLog(`${start}\n${end}`);
    } finally {
      closeSync(descriptor);
    }
  } catch {
    return undefined;
  }
}
