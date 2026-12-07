/**
 * Whose status line Claude Code runs on this computer (show-work-tokens). The office's own is marked by its script
 * name and the office's tag at the end of the command, the same tag its hooks carry, so setup can add it, the
 * Control tower can say "Plan meter: on", and disconnecting can remove it without touching anyone else's.
 */

/** The tag at the end of every command the office adds to Claude Code's settings. */
export const OFFICE_TAG = "parks-and-recs-reporter";
/** The office's status line script. */
export const PLAN_LINE_SCRIPT = "plan-line.ts";

/** "ours": the office's line. "theirs": a line of your own (never changed). "none": no status line. */
export type StatusLineOwner = "ours" | "theirs" | "none";

/** True for the office's own status line command. */
export function isOfficeLine(command: unknown): boolean {
  return (
    typeof command === "string" &&
    command.includes(`/packages/hooks/src/${PLAN_LINE_SCRIPT}"`) &&
    command.trimEnd().endsWith(` ${OFFICE_TAG}`)
  );
}

/**
 * Who owns the status line in Claude Code's settings text. A file that is not valid JSON counts as "theirs", so
 * the office never writes over something it cannot read.
 */
export function statusLineOwner(settingsText: string | undefined): StatusLineOwner {
  if (settingsText === undefined || settingsText.trim() === "") return "none";
  let settings: unknown;
  try {
    settings = JSON.parse(settingsText);
  } catch {
    return "theirs";
  }
  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) return "theirs";
  const line = (settings as { statusLine?: unknown }).statusLine;
  if (line === undefined || line === null) return "none";
  return isOfficeLine((line as { command?: unknown }).command) ? "ours" : "theirs";
}
