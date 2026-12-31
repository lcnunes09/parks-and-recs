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

/** How many CI machines run the functional browser smoke tests at once. */
export const SMOKE_GROUP_COUNT = 4;

/** How many CI machines run the design screenshot tests at once. */
export const DESIGN_GROUP_COUNT = 5;

/** The smoke test group names CI passes as E2E_GROUP, matching the `smoke` matrix in .github/workflows/ci.yml. */
export const SMOKE_GROUP_NAMES: readonly string[] = Array.from(
  { length: SMOKE_GROUP_COUNT },
  (_, i) => `smoke-${i + 1}`,
);

/** The design-shot group names CI passes as E2E_GROUP, matching the `design-shots` matrix in .github/workflows/ci.yml. */
export const DESIGN_GROUP_NAMES: readonly string[] = Array.from(
  { length: DESIGN_GROUP_COUNT },
  (_, i) => `design-${i + 1}`,
);

/** Every browser-test group across both suites. */
export const GROUP_NAMES: readonly string[] = [...SMOKE_GROUP_NAMES, ...DESIGN_GROUP_NAMES];

/** Total number of CI browser shards across both suites. */
export const GROUP_COUNT = GROUP_NAMES.length;

/** True for screenshot-heavy design check specs, which run separately from fast functional smoke tests. */
export function isDesignSpec(file: string): boolean {
  return file === "design.spec.ts" || file.endsWith("-design.spec.ts");
}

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
  "antigravity.spec.ts": 30,
  "answers.spec.ts": 28,
  "connections-design.spec.ts": 26,
  "local-fun-design.spec.ts": 40,
  "free-time-doing-design.spec.ts": 105,
  "compact-chat-entries.spec.ts": 26,
  "office.spec.ts": 24,
  "free-time-requests-design.spec.ts": 150,
  "filter-popup.spec.ts": 23,
  "heading-row.spec.ts": 22,
  "hire-cards-design.spec.ts": 30,
  "hire-cards.spec.ts": 30,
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

function packSuite(files: readonly string[], groupNames: readonly string[]): [string, string[]][] {
  const bins = groupNames.map((name) => ({ name, files: [] as string[], load: 0 }));
  const ordered = [...files].sort((a, b) => fileSeconds(b) - fileSeconds(a) || a.localeCompare(b));
  for (const file of ordered) {
    const lightest = bins.reduce((best, bin) => (bin.load < best.load ? bin : best));
    lightest.files.push(file);
    lightest.load += fileSeconds(file);
  }
  return bins.map((bin) => [bin.name, bin.files]);
}

/**
 * Deals `files` into the smoke and design suites separately: slowest first inside each suite, each to the lightest
 * group so far. Ties break by name, so the answer does not depend on the order the files were listed in, and every
 * CI machine works out the same split.
 */
export function assignGroups(files: readonly string[]): Record<string, string[]> {
  const smoke = files.filter((file) => !isDesignSpec(file));
  const design = files.filter(isDesignSpec);
  return Object.fromEntries([
    ...packSuite(smoke, SMOKE_GROUP_NAMES),
    ...packSuite(design, DESIGN_GROUP_NAMES),
  ]);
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
