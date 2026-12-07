import type { WorkKind } from "../events/index.ts";

/** The four stages of a feature, in order (work-pipeline). */
export const STAGES = ["spec", "build", "review", "ship"] as const;
export type Stage = (typeof STAGES)[number];

/** The words the office uses for each stage. */
export const STAGE_WORDS: Readonly<Record<Stage, string>> = {
  spec: "Spec",
  build: "Build",
  review: "Review",
  ship: "Ship",
};

/**
 * Which stage each kind of branch is. Data, not branches (Open/Closed): a new kind is one new row. Review is not
 * here: it is seen from the reviewer's own work, not from a branch.
 */
export const KIND_TO_STAGE: ReadonlyMap<WorkKind, Stage> = new Map<WorkKind, Stage>([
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

/** The roster teammates who normally do each stage, first choice first. Only used to say who a feature is "ready for". */
export const STAGE_TEAMMATES: Readonly<Record<Stage, readonly string[]>> = {
  spec: ["spec-writer", "ux-designer"],
  build: ["builder", "qa-tester"],
  review: ["reviewer"],
  ship: ["release-keeper"],
};

/** What the owner is asked to approve at the end of each stage (the last stage has nothing to approve). */
export const APPROVAL_WORDS: Readonly<Record<Exclude<Stage, "ship">, string>> = {
  spec: "approve the proposal",
  build: "approve the build",
  review: "approve the review",
};

/** The stage after this one, or undefined at the end. */
export function nextStage(stage: Stage): Stage | undefined {
  return STAGES[STAGES.indexOf(stage) + 1];
}
