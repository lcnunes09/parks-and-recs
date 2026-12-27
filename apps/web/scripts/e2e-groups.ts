/**
 * Which browser-test files run together in one CI job.
 *
 * Why: the 3D room is drawn in software on CI, so the browser tests are slow, and several wait in real time (the
 * office's day runs on a clock). Each spec file starts its own office on its own random port, so files never
 * share anything, and different groups can safely run at the same time on different machines.
 *
 * How the groups are made: every spec file has a measured time below (seconds, summed over its tests, copied from the
 * per-test times in a CI log). The files are dealt out slowest first, each to the group that is lightest so far, so
 * the groups end up with nearly the same total time. Nobody edits a group by hand any more: add a file, add its time,
 * and the split follows. A file with no time yet counts as DEFAULT_FILE_SECONDS, so a brand-new file is never skipped.
 *
 * The old hand-made lists ("design", "life", "panels", "rest") drifted: one took 9.7 minutes while another took 6, and
 * the guard only counted files, not time. The tests in e2e-groups.test.ts now fail when a group would pass its time
 * budget, when the split is lopsided, or when the CI matrix does not list the same groups as this file.
 */

/** How many CI machines run the browser tests at once. When a group goes over budget, raise this and the CI matrix. */
export const GROUP_COUNT = 7;

/** The names CI passes as E2E_GROUP, in the same order as the matrix in .github/workflows/ci.yml. */
export const GROUP_NAMES: readonly string[] = Array.from({ length: GROUP_COUNT }, (_, i) => `group-${i + 1}`);

/**
 * The most test time one group may hold, in seconds. Runner speed varies a lot: the same file took up to 1.7 times
 * longer on a slow machine, and a slow machine slows every file in its group. CI cuts a job off at 12 minutes (720 s),
 * so 360 s of estimated test time (about 10 minutes on the slowest machine seen, about 6 on a normal one; the groups hold about 310 s today, which leaves room for one more untimed file) keeps a
 * slow day from being cancelled.
 */
export const GROUP_BUDGET_SECONDS = 360;

/** What a spec file with no measured time counts as, in seconds. Slightly above the median file. */
export const DEFAULT_FILE_SECONDS = 30;

/** Seconds of test time per spec file, the average of two CI runs on 2026-12-21 (50707813457 and the first run of this split; about 32 minutes in total). */
export const E2E_FILE_SECONDS: Readonly<Record<string, number>> = {
  "design.spec.ts": 230,
  "library-details.spec.ts": 20,
  "split-handle.spec.ts": 190,
  "install-status-design.spec.ts": 183,
  "ready-to-merge-design.spec.ts": 175,
  "queue-counter-design.spec.ts": 120,
  "release-requests.spec.ts": 169,
  "release-board-cleanup-design.spec.ts": 139,
  "release-history-lines-design.spec.ts": 25,
  "release-card.spec.ts": 85,
  "connect-card-design.spec.ts": 40,
  "model-notes-design.spec.ts": 66,
  "life.spec.ts": 61,
  "no-desk-design.spec.ts": 57,
  "fixed-column.spec.ts": 57,
  "continuous.spec.ts": 54,
  "release-row-finished.spec.ts": 46,
  "tokens.spec.ts": 37,
  "left-column.spec.ts": 35,
  "release-board.spec.ts": 31,
  "answers.spec.ts": 28,
  "connections-design.spec.ts": 26,
  "local-fun-design.spec.ts": 40,
  "free-time-doing-design.spec.ts": 105,
  "compact-chat-entries.spec.ts": 26,
  "office.spec.ts": 24,
  "free-time-requests-design.spec.ts": 150,
  "filter-popup.spec.ts": 23,
  "heading-row.spec.ts": 22,
  "archive.spec.ts": 18,
  "chat-strip-follow.spec.ts": 17,
  "projects.spec.ts": 14,
  "quick-fix-row.spec.ts": 14,
  "role-choice.spec.ts": 14,
  "teammates.spec.ts": 14,
  "drawing-colours.spec.ts": 11,
  "chat-header-clean.spec.ts": 8,
  "quiet-work.spec.ts": 7,
  "chat-scroll.spec.ts": 7,
  "card-scroll.spec.ts": 6,
  "chat-inline-title.spec.ts": 6,
  "phone-chat.spec.ts": 5,
  "trail.spec.ts": 4,
  "cleanup-gaps-design.spec.ts": 3,
  "extra-names.spec.ts": 3,
  "chat-needs-bar.spec.ts": 2,
  "chat-look.spec.ts": 1,
  "working-count.spec.ts": 1,
};

const SECONDS = new Map(Object.entries(E2E_FILE_SECONDS));

/** Estimated seconds for one file: its measured time, or the default when nobody has timed it yet. */
export function fileSeconds(file: string): number {
  return SECONDS.get(file) ?? DEFAULT_FILE_SECONDS;
}

/** Estimated seconds a group of files takes. */
export function groupLoad(files: readonly string[]): number {
  return files.reduce((sum, file) => sum + fileSeconds(file), 0);
}

/**
 * Deals `files` into the groups: slowest first, each to the lightest group so far. Ties break by name, so the answer
 * does not depend on the order the files were listed in, and every CI machine works out the same split.
 */
export function assignGroups(files: readonly string[]): Record<string, string[]> {
  const bins = GROUP_NAMES.map((name) => ({ name, files: [] as string[], load: 0 }));
  const ordered = [...files].sort((a, b) => fileSeconds(b) - fileSeconds(a) || a.localeCompare(b));
  for (const file of ordered) {
    const lightest = bins.reduce((best, bin) => (bin.load < best.load ? bin : best));
    lightest.files.push(file);
    lightest.load += fileSeconds(file);
  }
  return Object.fromEntries(bins.map((bin) => [bin.name, bin.files]));
}

/**
 * True when `file` (for example "life.spec.ts") belongs to `group`, given every spec file there is.
 * No group at all means "run everything".
 */
export function runsInGroup(group: string | undefined, file: string, allFiles: readonly string[]): boolean {
  if (group === undefined || group === "") return true;
  if (!GROUP_NAMES.includes(group)) throw new Error(`Unknown browser test group "${group}"`);
  return new Map(Object.entries(assignGroups(allFiles))).get(group)?.includes(file) ?? false;
}
