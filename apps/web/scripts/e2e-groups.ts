/**
 * Which browser-test files run together in one CI job.
 *
 * Why: the 3D room is drawn in software on CI, so the browser tests are slow, and several wait in real time (the
 * office's day runs on a clock). Each spec file starts its own office on its own random port, so files never
 * share anything, and different groups can safely run at the same time on different machines.
 *
 * The groups are balanced by measured CI time per file (release-requests alone takes about 4.5 minutes, so it stays in "rest"):
 *   design 1 file · life 4 files · panels 10 files (the release, token and column screens) · everything else.
 * The old single catch-all took 11 of its 12 minutes, so the release, token and column screens moved to "panels".
 * The catch-all had grown to 21 files, past its guard limit, so the longest of them (the model note screens, about 45 s of
 * test time) moved to "life", the quickest group.
 * The release board clean-up pictures (16 cases, about 2 minutes) are not named on purpose: they push "life" and "design"
 * toward the 12-minute limit, and "rest" is the quickest group (about 6 minutes).
 * A file nobody has named lands in the "rest" group, so a new test file can never be skipped by accident.
 */
export const E2E_GROUPS: Readonly<Record<string, readonly string[]>> = {
  design: ["design.spec.ts", "split-handle.spec.ts"],
  life: [
    "life.spec.ts",
    "continuous.spec.ts",
    "quiet-work.spec.ts",
    "model-notes-design.spec.ts",
    "no-desk-design.spec.ts",
    "ready-to-merge-design.spec.ts",
    "queue-counter-design.spec.ts",
  ],
  panels: [
    "release-card.spec.ts",
    "install-status-design.spec.ts",
    "heading-row.spec.ts",
    "release-board.spec.ts",
    "release-row-finished.spec.ts",
    "tokens.spec.ts",
    "left-column.spec.ts",
    "fixed-column.spec.ts",
    "answers.spec.ts",
    "filter-popup.spec.ts",
    "compact-chat-entries.spec.ts",
  ],
};

/** The group that runs every file not named above. */
export const REST = "rest";

/** True when `file` (for example "life.spec.ts") belongs to `group`. No group at all means "run everything". */
export function runsInGroup(group: string | undefined, file: string): boolean {
  if (group === undefined || group === "") return true;
  if (group === REST) return !Object.values(E2E_GROUPS).some((files) => files.includes(file));
  const named = Object.entries(E2E_GROUPS).find(([name]) => name === group);
  if (!named) throw new Error(`Unknown browser test group "${group}"`);
  return named[1].includes(file);
}
