/*
 * A short managed block in the owner's personal Claude instructions (`~/.claude/CLAUDE.md`), holding the office's
 * standing rules for sessions on this computer (connect-every-project). It sits between two marker lines, so adding
 * it twice changes nothing and removing it takes out exactly that block and nothing else. The setup command only
 * writes it after asking; this file is pure text planning with no disk access.
 *
 * Only Claude on this computer reads that file. A Claude cloud project's threads run in the cloud and never see it:
 * the same text must be pasted into that project's own instructions (see `docs/cloud-crew.md`).
 */

export const NOTE_START =
  "<!-- parks-and-recs:start (managed block, removed by office:disconnect-claude) -->";
export const NOTE_END = "<!-- parks-and-recs:end -->";

/** The rules, in plain sentences a session can follow. Kept in one place so the Connections card copies the same text. */
export const NOTE_RULES: readonly string[] = [
  "When you start a thread, begin its title with its role (for example `Builder: ...`) and put the two lines `Role: <role>` and `Feature: <topic or none>` at the very top of its instructions.",
  "After you open a pull request, subscribe to its check and review activity and wait for the event instead of polling.",
  "Report to the owner only once checks have passed on the current head and the pull request merges cleanly.",
  "If the owner says a pull request is already green, re-check at once and answer; never rely on an earlier status.",
  "Never ask the owner to check whether checks are green.",
];

/** The whole block, markers included, ending with one newline. */
export function noteBlock(): string {
  return `${NOTE_START}\n## Parks & Recs office\n\n${NOTE_RULES.map((rule) => `- ${rule}`).join("\n")}\n${NOTE_END}\n`;
}

/** The text of the instructions that holds this block's markers: each on a line of its own. */
const lineStart = (text: string, marker: string, from = 0): number => {
  let at = text.indexOf(marker, from);
  while (at !== -1) {
    const before = at === 0 || text.charAt(at - 1) === "\n";
    const after = text.slice(at + marker.length).startsWith("\n") || at + marker.length === text.length;
    if (before && after) return at;
    at = text.indexOf(marker, at + 1);
  }
  return -1;
};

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
  return { from: start, to: text.charAt(after) === "\n" ? after + 1 : after };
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
  const found = find(text);
  if (found !== undefined) {
    const newText = `${text.slice(0, found.from)}${noteBlock()}${text.slice(found.to)}`;
    return { newText, changed: newText !== text };
  }
  const gap = text === "" ? "" : text.endsWith("\n\n") ? "" : text.endsWith("\n") ? "\n" : "\n\n";
  return { newText: `${text}${gap}${noteBlock()}`, changed: true };
}

/**
 * Takes the block out with the one blank line that set it apart, and leaves every other byte as it was: at the end of
 * the file that is the blank line before it, elsewhere the blank line after it.
 */
export function planRemoveNote(text: string): string {
  const found = find(text);
  if (found === undefined) return text;
  const { from, to } = found;
  if (to >= text.length) {
    const gap = from >= 2 && text.slice(from - 2, from) === "\n\n" ? 1 : 0;
    return text.slice(0, from - gap);
  }
  return `${text.slice(0, from)}${text.slice(text.charAt(to) === "\n" ? to + 1 : to)}`;
}
