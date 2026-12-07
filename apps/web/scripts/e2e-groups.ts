/**
 * Which browser-test files run together in one CI job.
 *
 * Why: the 3D room is drawn in software on CI, so the browser tests are slow, and several wait in real time (the
 * office's day runs on a clock). Each spec file starts its own office on its own random port, so files never
 * share anything, and different groups can safely run at the same time on different machines.
 *
 * The groups are balanced by how long each file takes (seconds, measured on CI):
 *   design 160 · life 85 + continuous 61 + quiet-work 6 · everything else about 140.
 * A file nobody has named lands in the "rest" group, so a new test file can never be skipped by accident.
 */
export const E2E_GROUPS: Readonly<Record<string, readonly string[]>> = {
  design: ["design.spec.ts"],
  life: ["life.spec.ts", "continuous.spec.ts", "quiet-work.spec.ts"],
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
