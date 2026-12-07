import { OFFICE_TAG, PLAN_LINE_SCRIPT, statusLineOwner } from "@parks-and-recs/core";
import { parseSettings, quoted, serialize } from "./settings.ts";

/**
 * Adding and removing the office's status line in Claude Code's settings (show-work-tokens). Claude Code runs one
 * status line command, so the office adds its own only when you have none, and never changes yours.
 */

/** The command Claude Code runs for the office's status line. Paths are quoted; the tag marks it as ours. */
export function planLineCommand(nodePath: string, officeCurrent: string): string {
  return `${quoted(nodePath)} ${quoted(`${officeCurrent}/packages/hooks/src/${PLAN_LINE_SCRIPT}`)} ${OFFICE_TAG}`;
}

/**
 * The settings text with the office's status line, the same text when it is already there, or undefined when the
 * status line is yours (or the file cannot be read): then nothing must change.
 */
export function withPlanLine(settingsText: string | undefined, command: string): string | undefined {
  const owner = statusLineOwner(settingsText);
  if (owner === "theirs") return undefined;
  if (owner === "ours") return settingsText;
  return serialize({ ...parseSettings(settingsText), statusLine: { type: "command", command, padding: 0 } });
}

/** The settings text without the office's status line. Yours, or a file it cannot read, comes back unchanged. */
export function withoutPlanLine(settingsText: string): string {
  if (statusLineOwner(settingsText) !== "ours") return settingsText;
  const { statusLine: _removed, ...rest } = parseSettings(settingsText);
  return serialize(rest);
}
