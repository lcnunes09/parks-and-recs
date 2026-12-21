import { GUIDE_URL, GUIDE_VERSION, STANDING_RULES } from "@parks-and-recs/core";

/*
 * A short managed block in the owner's personal Claude instructions (`~/.claude/CLAUDE.md`), holding the office's
 * standing rules for sessions on this computer (connect-every-project). It sits between two marker lines, so adding
 * it twice changes nothing and removing it takes out exactly that block and nothing else. The setup command only
 * writes it after asking; this file is pure text planning with no disk access.
 *
 * Only Claude on this computer reads that file. A Claude cloud project's threads run in the cloud and never see it:
 * the same text must be pasted into that project's own instructions (see `docs/working-with-parks-and-recs.md`).
 */

export const NOTE_START =
  "<!-- parks-and-recs:start (managed block, removed by office:disconnect-claude) -->";
export const NOTE_END = "<!-- parks-and-recs:end -->";

/** The rules live once, in core, so the Connections card copies exactly what this block holds. */
export const NOTE_RULES: readonly string[] = STANDING_RULES;

/** The whole block, markers included, ending with one newline. */
export function noteBlock(): string {
  return `${NOTE_START}\n## Parks & Recs office\n\nParks & Recs guide, version ${GUIDE_VERSION}  (${GUIDE_URL})\n\n${NOTE_RULES.map((rule) => `- ${rule}`).join("\n")}\n${NOTE_END}\n`;
}

/** The text of the instructions that holds this block's markers: each on a line of its own. */
const lineStart = (text: string, marker: string, from = 0): number => {
  let at = text.indexOf(marker, from);
  while (at !== -1) {
    const before = at === 0 || text.charAt(at - 1) === "\n";
    const rest = text.slice(at + marker.length);
    const after = rest.startsWith("\n") || rest.startsWith("\r\n") || rest === "";
    if (before && after) return at;
    at = text.indexOf(marker, at + 1);
  }
  return -1;
};

/** The line break at that place ("\r\n" for a file saved on Windows, "\n", or nothing at the end). */
const lineBreakAt = (text: string, at: number): string =>
  text.startsWith("\r\n", at) ? "\r\n" : text.startsWith("\n", at) ? "\n" : "";

/** The file's own line ending, so replacing the block never mixes the two kinds. */
const lineEnding = (text: string): string => (text.includes("\r\n") ? "\r\n" : "\n");

interface Found {
  readonly from: number;
  /** Index just past the end marker's line break. */
  readonly to: number;
}

/** Where our block is, nothing when there is none; throws when the markers are not a clean pair. */
function find(text: string): Found | undefined {
  const start = lineStart(text, NOTE_START);
  const end = start === -1 ? lineStart(text, NOTE_END) : lineStart(text, NOTE_END, start);
  if (start === -1 && end === -1) return undefined;
  if (start === -1 || end === -1 || lineStart(text, NOTE_START, start + 1) !== -1) {
    throw new Error(
      "The managed block in your personal Claude instructions is incomplete, so it was left untouched.",
    );
  }
  const after = end + NOTE_END.length;
  return { from: start, to: after + lineBreakAt(text, after).length };
}

export const hasNote = (text: string): boolean => {
  try {
    return find(text) !== undefined;
  } catch {
    return false;
  }
};

export interface NotePlan {
  readonly newText: string;
  readonly changed: boolean;
}

/** Adds the block at the end (after a blank line), or brings an existing one up to date where it is. */
export function planAddNote(original: string | undefined): NotePlan {
  const text = original ?? "";
  const eol = lineEnding(text);
  const block = noteBlock().replaceAll("\n", eol);
  const found = find(text);
  if (found !== undefined) {
    const newText = `${text.slice(0, found.from)}${block}${text.slice(found.to)}`;
    return { newText, changed: newText !== text };
  }
  const gap = text === "" ? "" : text.endsWith(eol + eol) ? "" : text.endsWith(eol) ? eol : eol + eol;
  return { newText: `${text}${gap}${block}`, changed: true };
}

/**
 * Takes the block out with the one blank line that set it apart, and leaves every other byte as it was: at the end of
 * the file that is the blank line before it, elsewhere the blank line after it.
 */
export function planRemoveNote(text: string): string {
  const found = find(text);
  if (found === undefined) return text;
  const { from, to } = found;
  const eol = lineEnding(text);
  if (to >= text.length) {
    const gap =
      from >= 2 * eol.length && text.slice(from - 2 * eol.length, from) === eol + eol ? eol.length : 0;
    return text.slice(0, from - gap);
  }
  return `${text.slice(0, from)}${text.slice(to + lineBreakAt(text, to).length)}`;
}

/** How many of the current rules the existing block does not hold yet (nothing when there is no block). */
export function countRulesToAdd(original: string): number {
  const found = find(original);
  if (found === undefined) return 0;
  const present = new Set(
    original
      .slice(found.from, found.to)
      .split(/\r?\n/)
      .map((line) => line.replace(/^- /, "")),
  );
  return NOTE_RULES.filter((rule) => !present.has(rule)).length;
}
