import { isFeatureName, roleKeyOfTag, TITLE_TAG } from "@parks-and-recs/core";

/** What the two labelled lines of a first message gave: only matched values, never the message. */
export interface FirstLines {
  /** One tag of the closed role list, in lowercase ("quick fix"). */
  readonly role?: string;
  /** A topic name of letters, numbers and dashes. */
  readonly feature?: string;
}

/** Only the first lines of a message count when a labelled line stands alone. */
const LINES_LOOKED_AT = 2;

/** How much of a message is searched for the pair or the title line (find-thread-role-reliably). */
const CHARACTERS_LOOKED_AT = 64_000;

/** What may stand before a labelled line: spaces, quote marks and list dashes. */
const LINE_PREFIX = /^[\s>*-]+/;

/** One labelled line: `Role: Builder` or `Feature: seat-threads`, with any capitals and spacing. */
const LABELLED = /^(role|feature)\s*:\s*(.*?)\s*$/i;

/** The title line the project chat's background text carries: `Thread title: "Builder: Fix export"`. */
const TITLE_LINE = /^[ \t>*-]*thread title:\s*(?:"|&quot;)(.*?)(?:"|&quot;)\s*$/im;

type Labelled = { readonly label: "role" | "feature"; readonly value: string };

/** The labelled line a text line is, or nothing. Indent, quote marks and list dashes in front are ignored. */
function labelledOf(line: string): Labelled | undefined {
  const match = LABELLED.exec(line.replace(LINE_PREFIX, ""));
  const label = match?.[1]?.toLowerCase();
  const value = match?.[2];
  return (label === "role" || label === "feature") && value !== undefined ? { label, value } : undefined;
}

/** Only matched values come out: a role of the closed list, a plain topic name, never `none`. */
function matched(lines: readonly Labelled[]): FirstLines {
  let role: string | undefined;
  let feature: string | undefined;
  for (const { label, value } of lines) {
    if (label === "role" && role === undefined) role = roleKeyOfTag(value);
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

/**
 * Reads the `Role:` and `Feature:` lines a thread's first message names (seat-threads-by-role,
 * find-thread-role-reliably), in this order:
 * 1. labelled lines at the very start of the message (the first two non-empty lines);
 * 2. a pair of neighbouring `Role:` and `Feature:` lines anywhere in the first 64,000 characters, in either order
 *    (a project thread's message is wrapped in background text, so the pair comes late);
 * 3. the role tag at the start of the `Thread title:` line, when the lines gave no role.
 * The role must be one of the closed list and the feature a plain topic name; `Feature: none` says there is none.
 * Only the matched values are returned, so the rest of the message never leaves the computer.
 */
export function firstLinesOf(message: string | undefined): FirstLines {
  const text = (message ?? "").slice(0, CHARACTERS_LOOKED_AT);
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);

  const start: Labelled[] = [];
  for (const line of lines.slice(0, LINES_LOOKED_AT)) {
    const found = labelledOf(line);
    // The message must start with the labelled lines: the first line that is not one ends the reading.
    if (found === undefined) break;
    start.push(found);
  }
  const atStart = matched(start);
  if (atStart.role !== undefined) return atStart;

  for (let index = 0; index + 1 < lines.length; index += 1) {
    const first = labelledOf(lines.at(index) ?? "");
    const second = labelledOf(lines.at(index + 1) ?? "");
    if (first === undefined || second === undefined || first.label === second.label) continue;
    const pair = matched([first, second]);
    if (pair.role !== undefined) return pair;
    // A pair that did not match is used up: its second line never starts another pair.
    index += 1;
  }

  const title = TITLE_LINE.exec(text)?.[1];
  const fromTitleTag = roleKeyOfTag(title === undefined ? undefined : TITLE_TAG.exec(title)?.[1]);
  const fromTitle = fromTitleTag === undefined ? {} : { role: fromTitleTag };
  return { ...atStart, ...fromTitle };
}

/**
 * The thread's own title from the `Thread title:` line of a project thread's wrapped first message, for a thread
 * whose title Claude did not send (find-thread-role-reliably). One line of at most 80 plain characters, or nothing;
 * the rest of the message never leaves the computer.
 */
export function threadTitleOf(message: string | undefined): string | undefined {
  return plainTitle(TITLE_LINE.exec((message ?? "").slice(0, CHARACTERS_LOOKED_AT))?.[1]);
}

/** A title as it may be sent: one line of plain text, at most 80 characters, never empty. */
export function plainTitle(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  const title = text.trim();
  // eslint-disable-next-line no-control-regex -- a title is one line of plain text
  return title !== "" && title.length <= 80 && !/[\u0000-\u001f\u007f]/.test(title) ? title : undefined;
}
