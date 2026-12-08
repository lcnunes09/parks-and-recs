import { isFeatureName, ROLE_TAGS } from "@parks-and-recs/core";

/** What the two labelled lines of a first message gave: only matched values, never the message. */
export interface FirstLines {
  /** One tag of the closed role list, in lowercase ("quick fix"). */
  readonly role?: string;
  /** A topic name of letters, numbers and dashes. */
  readonly feature?: string;
}

/** Only the first lines of a message are looked at, so the same words later in a request never count. */
const LINES_LOOKED_AT = 2;

/** One labelled line: `Role: Builder` or `Feature: seat-threads`, with any capitals and spacing. */
const LABELLED = /^\s*(role|feature)\s*:\s*(.*?)\s*$/i;

/**
 * Reads the `Role:` and `Feature:` lines a thread's first message starts with (seat-threads-by-role). The role must
 * be one of the closed list and the feature a plain topic name; anything else is ignored, and `Feature: none` says
 * there is none. It looks at the first two non-empty lines only and returns just the matched values, so the rest
 * of the message never leaves the computer.
 */
export function firstLinesOf(message: string | undefined): FirstLines {
  const lines = (message ?? "")
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, LINES_LOOKED_AT);
  let role: string | undefined;
  let feature: string | undefined;
  for (const line of lines) {
    const match = LABELLED.exec(line);
    const label = match?.[1]?.toLowerCase();
    const value = match?.[2];
    // The message must start with the labelled lines: the first line that is not one ends the reading.
    if (label === undefined || value === undefined) break;
    const plain = value.replace(/\s+/g, " ").toLowerCase();
    if (label === "role" && role === undefined && ROLE_TAGS.has(plain)) role = plain;
    if (
      label === "feature" &&
      feature === undefined &&
      value.toLowerCase() !== "none" &&
      isFeatureName(value)
    )
      feature = value;
  }
  return { ...(role === undefined ? {} : { role }), ...(feature === undefined ? {} : { feature }) };
}
