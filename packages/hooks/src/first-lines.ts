import { isStatedProjectName, isFeatureName, roleKeyOfTag, TITLE_TAG } from "@parks-and-recs/core";

/** What the two labelled lines of a first message gave: only matched values, never the message. */
export interface FirstLines {
  /** One tag of the closed role list, in lowercase ("quick fix"). */
  readonly role?: string;
  /** A topic name of letters, numbers and dashes. */
  readonly feature?: string;
  /** A plain project name stated by a `Project:` line or the title's trailing brackets (report-project-name-for-every-thread). */
  readonly project?: string;
  /** The library agent a thread followed, a plain name or address word (shared-agent-library). */
  readonly agent?: string;
  /** The version of that agent the thread says it followed: a whole number from 1. */
  readonly agentVersion?: number;
}

/** `iOS builder@3`: a plain name, then an at sign and a whole version. Anything else is dropped as a whole. */
const AGENT_VALUE = /^([A-Za-z0-9][A-Za-z0-9 ._-]{0,39}?)\s*@\s*(\d{1,7})$/;
const MAX_AGENT_VERSION = 1_000_000;

function agentOf(value: string): { agent: string; agentVersion: number } | undefined {
  const match = AGENT_VALUE.exec(value.trim());
  const version = Number(match?.[2]);
  if (match === null || match[1] === undefined || version < 1 || version > MAX_AGENT_VERSION)
    return undefined;
  return { agent: match[1].trim(), agentVersion: version };
}

/** Only the first lines of a message count when a labelled line stands alone. */
const LINES_LOOKED_AT = 4;

/** How much of a message is searched for the pair or the title line (find-thread-role-reliably). */
const CHARACTERS_LOOKED_AT = 64_000;

/** What may stand before a labelled line: spaces, quote marks and list dashes. */
const LINE_PREFIX = /^[\s>*-]+/;

/** One labelled line: `Role: Builder` or `Feature: seat-threads`, with any capitals and spacing. */
const LABELLED = /^(role|feature|project|agent)\s*:\s*(.*?)\s*$/i;

/** The title line the project chat's background text carries: `Thread title: "Builder: Fix export"`. */
const TITLE_LINE = /^[ \t>*-]*thread title:\s*(?:"|&quot;)(.*?)(?:"|&quot;)\s*$/im;

type Labelled = { readonly label: "role" | "feature" | "project" | "agent"; readonly value: string };

/** The name a thread states for its project: a plain name of the same shape the owner may use, never `unknown`. */
function plainProjectName(text: string | undefined): string | undefined {
  const name = text?.trim();
  return name !== undefined && isStatedProjectName(name) ? name : undefined;
}

/** A name in square brackets at the very end of a title, such as `Builder: Fix export [Next game]`. */
const TITLE_BRACKETS = /\[([^[\]]*)\]\s*$/;

/** The labelled line a text line is, or nothing. Indent, quote marks and list dashes in front are ignored. */
function labelledOf(line: string): Labelled | undefined {
  const match = LABELLED.exec(line.replace(LINE_PREFIX, ""));
  const label = match?.[1]?.toLowerCase();
  const value = match?.[2];
  return (label === "role" || label === "feature" || label === "project" || label === "agent") &&
    value !== undefined
    ? { label, value }
    : undefined;
}

/**
 * Only matched values come out: a role of the closed list, a plain topic name (never `none`) and, when the group holds
 * both a `Role:` and a `Feature:` line and its role matched, the first plain project name. A group whose role did not
 * match gives nothing, so a lone or stray `Project:` line never counts.
 */
function matched(lines: readonly Labelled[]): FirstLines {
  let role: string | undefined;
  let feature: string | undefined;
  let project: string | undefined;
  let agent: { agent: string; agentVersion: number } | undefined;
  for (const { label, value } of lines) {
    if (label === "role" && role === undefined) role = roleKeyOfTag(value);
    if (
      label === "feature" &&
      feature === undefined &&
      value.toLowerCase() !== "none" &&
      isFeatureName(value)
    )
      feature = value;
    if (label === "project" && project === undefined) project = plainProjectName(value);
    if (label === "agent" && agent === undefined) agent = agentOf(value);
  }
  const hasBoth =
    lines.some(({ label }) => label === "role") && lines.some(({ label }) => label === "feature");
  return {
    ...(role === undefined ? {} : { role }),
    ...(feature === undefined ? {} : { feature }),
    ...(role !== undefined && hasBoth && project !== undefined ? { project } : {}),
    ...(role !== undefined && hasBoth && agent !== undefined ? agent : {}),
  };
}

/** The runs of neighbouring labelled lines in a message, each with where it starts among the non-empty lines. */
function runsOf(lines: readonly string[]): { readonly start: number; readonly lines: Labelled[] }[] {
  const runs: { start: number; lines: Labelled[] }[] = [];
  let current: { start: number; lines: Labelled[] } | undefined;
  lines.forEach((line, index) => {
    const found = labelledOf(line);
    if (found === undefined) {
      current = undefined;
      return;
    }
    // A second Role or Feature line starts a new group, so two neighbouring groups never merge into one.
    if (
      current !== undefined &&
      found.label !== "project" &&
      found.label !== "agent" &&
      current.lines.some(({ label }) => label === found.label)
    )
      current = undefined;
    if (current === undefined) {
      current = { start: index, lines: [] };
      runs.push(current);
    }
    current.lines.push(found);
  });
  return runs;
}

/**
 * Reads the `Role:` and `Feature:` lines a thread's first message names (seat-threads-by-role,
 * find-thread-role-reliably), in this order:
 * 1. labelled lines at the very start of the message (the first two non-empty lines);
 * 2. a group of neighbouring `Role:` and `Feature:` lines anywhere in the first 64,000 characters, in either order
 *    (a project thread's message is wrapped in background text, so the group comes late); a `Project:` line may sit
 *    in any position of the group and is read as the project name (a lone `Project:` line never counts);
 * 3. the role tag at the start of the `Thread title:` line, when the lines gave no role.
 * When no `Project:` line was found, a name in square brackets at the end of the title line is the project name.
 * The role must be one of the closed list and the feature a plain topic name; `Feature: none` says there is none.
 * Only the matched values are returned, so the rest of the message never leaves the computer.
 */
export function firstLinesOf(message: string | undefined): FirstLines {
  const text = (message ?? "").slice(0, CHARACTERS_LOOKED_AT);
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);

  const runs = runsOf(lines);
  const first = runs.at(0);
  // The message must start with the labelled lines: only a run beginning at the first line counts at the start.
  const atStart = first?.start === 0 ? matched(first.lines.slice(0, LINES_LOOKED_AT)) : {};
  if (atStart.role !== undefined) return withTitleProject(atStart, text);

  for (const run of runs) {
    // Away from the start a run counts only when it holds both a Role and a Feature line.
    const labels = new Set(run.lines.map(({ label }) => label));
    if (run.start === 0 || !labels.has("role") || !labels.has("feature")) continue;
    const pair = matched(run.lines);
    if (pair.role !== undefined) return withTitleProject(pair, text);
  }

  const title = TITLE_LINE.exec(text)?.[1];
  const fromTitleTag = roleKeyOfTag(title === undefined ? undefined : TITLE_TAG.exec(title)?.[1]);
  const fromTitle = fromTitleTag === undefined ? {} : { role: fromTitleTag };
  return withTitleProject({ ...atStart, ...fromTitle }, text);
}

/** The project name from the end of the title line, only when the lines gave none. */
function withTitleProject(found: FirstLines, text: string): FirstLines {
  if (found.project !== undefined) return found;
  const title = TITLE_LINE.exec(text)?.[1];
  const project = plainProjectName(title === undefined ? undefined : TITLE_BRACKETS.exec(title)?.[1]);
  return project === undefined ? found : { ...found, project };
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
