import { closeSync, openSync, readSync } from "node:fs";
import { join, resolve, sep } from "node:path";

/*
 * Reads the first message of a session from the session's own log, so a thread's role can still be found when the
 * hook that saw the first prompt could not name it (find-thread-role-reliably, "A thread's role is found later too").
 * Nothing here is sent anywhere: the caller keeps only the matched role and feature (`firstLinesOf`).
 */

/** How much of the start of a log is looked at: the first message of a project thread is about 30,000 characters. */
const BYTES_LOOKED_AT = 512 * 1024;

/** The text of a message's content: a plain string, or the text parts of a list of parts. */
function textOf(content: unknown): string | undefined {
  if (typeof content === "string") return content.length > 0 ? content : undefined;
  if (!Array.isArray(content)) return undefined;
  const parts = content.flatMap((part: unknown) =>
    typeof part === "object" && part !== null && "text" in part && typeof part.text === "string"
      ? [part.text]
      : [],
  );
  return parts.length > 0 ? parts.join("\n") : undefined;
}

/** The first message from the person's side in a log's text, or nothing. A cut-off last line is ignored. */
export function firstMessageOf(log: string): string | undefined {
  for (const line of log.split(/\r?\n/)) {
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (typeof entry !== "object" || entry === null || !("type" in entry) || entry.type !== "user") continue;
    const message = "message" in entry ? entry.message : undefined;
    const text =
      typeof message === "object" && message !== null && "content" in message
        ? textOf(message.content)
        : undefined;
    if (text !== undefined) return text;
  }
  return undefined;
}

/**
 * The session log a hook's payload points to, or nothing: it must be a `.jsonl` file inside the Claude folder under
 * `home`. The path comes from the payload, so anything else is refused.
 */
export function logFileOf(transcriptPath: unknown, home: string): string | undefined {
  if (typeof transcriptPath !== "string") return undefined;
  const claudeFolder = resolve(join(home, ".claude")) + sep;
  const file = resolve(transcriptPath);
  return file.startsWith(claudeFolder) && file.endsWith(".jsonl") ? file : undefined;
}

/**
 * The first message of the session log at `transcriptPath`, read from the start of the file only. Anything that is
 * not a log inside the Claude folder, and any trouble reading, gives nothing.
 */
export function readFirstMessage(transcriptPath: unknown, home: string): string | undefined {
  const file = logFileOf(transcriptPath, home);
  if (file === undefined) return undefined;
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- checked above: a log inside the Claude folder
    const descriptor = openSync(file, "r");
    try {
      const buffer = Buffer.alloc(BYTES_LOOKED_AT);
      const read = readSync(descriptor, buffer, 0, BYTES_LOOKED_AT, 0);
      return firstMessageOf(buffer.toString("utf8", 0, read));
    } finally {
      closeSync(descriptor);
    }
  } catch {
    return undefined;
  }
}
