import { homedir } from "node:os";
import { join } from "node:path";
import { statusLineOwner } from "@parks-and-recs/core";
import { readIfThere as read, writeAtomically } from "./cli-io.ts";
import { planLineCommand, withoutPlanLine, withPlanLine } from "./plan-line-settings.ts";

/*
 * The office's status line in Claude Code's settings (show-work-tokens), for `office:setup`, which asks first:
 *   status  exit 0 when the office's line is on, 1 when there is no status line, 3 when you have your own
 *   add     adds the office's line when there is none (yours is never changed)
 *   remove  removes the office's line only
 */

const settingsPath = join(homedir(), ".claude", "settings.json");
const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const command = planLineCommand(process.execPath, join(officeHome, "current"));

/** Exit code for `status`, so setup can tell the three cases apart without reading your settings itself. */
const STATUS_CODE = { ours: 0, none: 1, theirs: 3 } as const;

function add(): number {
  const current = read(settingsPath);
  const next = withPlanLine(current, command);
  if (next === undefined) {
    console.log(
      "You already have a status line, so it was left as it is. docs/work-tokens.md shows how to add the office's.",
    );
    return 3;
  }
  if (next !== current) writeAtomically(settingsPath, next);
  console.log("The office's status line is on. It shows in your next Claude Code session in a terminal.");
  return 0;
}

function remove(): number {
  const current = read(settingsPath);
  if (current !== undefined) writeAtomically(settingsPath, withoutPlanLine(current));
  return 0;
}

const action = process.argv[2];
process.exitCode =
  action === "status"
    ? STATUS_CODE[statusLineOwner(read(settingsPath))]
    : action === "add"
      ? add()
      : action === "remove"
        ? remove()
        : (console.error("Usage: plan-line-cli <status|add|remove>"), 2);
