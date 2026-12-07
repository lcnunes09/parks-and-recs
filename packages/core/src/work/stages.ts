import type { ThreadKind } from "./thread-kind.ts";

/** The four stages of a feature, in order (work-pipeline). */
export const STAGES = ["spec", "build", "review", "ship"] as const;
export type Stage = (typeof STAGES)[number];

/** The words the office uses for each stage. */
const STAGE_NAMES: ReadonlyMap<Stage, string> = new Map<Stage, string>([
  ["spec", "Spec"],
  ["build", "Build"],
  ["review", "Review"],
  ["ship", "Ship"],
]);

/** "Spec", "Build", "Review" or "Ship". */
export const stageWord = (stage: Stage): string => STAGE_NAMES.get(stage) ?? stage;

/**
 * Which stage each kind of branch is. Data, not branches (Open/Closed): a new kind is one new row. Review is not
 * here: it is seen from the reviewer's own work, not from a branch.
 */
export const KIND_TO_STAGE: ReadonlyMap<ThreadKind, Stage> = new Map<ThreadKind, Stage>([
  ["spec", "spec"],
  ["docs", "spec"],
  ["feat", "build"],
  ["fix", "build"],
  ["refactor", "build"],
  ["perf", "build"],
  ["test", "build"],
  ["release", "ship"],
  ["ci", "ship"],
  ["chore", "ship"],
  ["build", "ship"],
]);

const TEAMMATES: ReadonlyMap<Stage, readonly string[]> = new Map<Stage, readonly string[]>([
  ["spec", ["spec-writer", "ux-designer"]],
  ["build", ["builder", "qa-tester"]],
  ["review", ["reviewer"]],
  ["ship", ["release-keeper"]],
]);

/** The teammates who normally do a stage, first choice first. */
export const stageTeammates = (stage: Stage): readonly string[] => TEAMMATES.get(stage) ?? [];

/** What the owner is asked to approve at the end of each stage (the last stage has nothing to approve). */
const APPROVALS: ReadonlyMap<Stage, string> = new Map<Stage, string>([
  ["spec", "approve the proposal"],
  ["build", "approve the build"],
  ["review", "approve the review"],
]);

/** What you tap for a finished stage, such as "approve the proposal". */
export const approvalWords = (stage: Stage): string => APPROVALS.get(stage) ?? "approve";

/** The stage after this one, or undefined at the end. */
export function nextStage(stage: Stage): Stage | undefined {
  return STAGES[STAGES.indexOf(stage) + 1];
}
