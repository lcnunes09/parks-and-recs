import type { WorkKind } from "../events/index.ts";

/** The six stages a piece of work can pass through, in order (seat-threads-by-role). A row lists only its chain's. */
export const STAGES = ["design", "spec", "build", "review", "qa", "ship"] as const;
export type Stage = (typeof STAGES)[number];

/** The words the office uses for each stage. */
const STAGE_NAMES: ReadonlyMap<Stage, string> = new Map<Stage, string>([
  ["design", "Design"],
  ["spec", "Spec"],
  ["build", "Build"],
  ["review", "Review"],
  ["qa", "QA"],
  ["ship", "Ship"],
]);

/** "Design", "Spec", "Build", "Review", "QA" or "Ship". */
export const stageWord = (stage: Stage): string => STAGE_NAMES.get(stage) ?? stage;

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

/**
 * Which stage each role works in (seat-threads-by-role). A role that is named decides the stage, so a reviewer's
 * thread on the builder's branch is review work, not build work. The generalist has no stage: it finds things out.
 */
export const ROLE_TO_STAGE: ReadonlyMap<string, Stage> = new Map<string, Stage>([
  ["spec-writer", "spec"],
  ["ux-designer", "design"],
  ["builder", "build"],
  ["reviewer", "review"],
  ["qa-tester", "qa"],
  ["release-keeper", "ship"],
]);

const TEAMMATES: ReadonlyMap<Stage, readonly string[]> = new Map<Stage, readonly string[]>([
  ["design", ["ux-designer"]],
  ["spec", ["spec-writer"]],
  ["build", ["builder"]],
  ["review", ["reviewer"]],
  ["qa", ["qa-tester"]],
  ["ship", ["release-keeper"]],
]);

/** The teammates who normally do a stage, first choice first. */
export const stageTeammates = (stage: Stage): readonly string[] => TEAMMATES.get(stage) ?? [];

/** What the owner is asked to approve at the end of each stage (the last stage has nothing to approve). */
const APPROVALS: ReadonlyMap<Stage, string> = new Map<Stage, string>([
  ["design", "approve the prototype"],
  ["spec", "approve the proposal"],
  ["build", "approve the build"],
  ["review", "approve the review"],
  ["qa", "approve the test result"],
]);

/** What you tap for a finished stage, such as "approve the proposal". */
export const approvalWords = (stage: Stage): string => APPROVALS.get(stage) ?? "approve";

/** The stages of a quick fix: build and review, then the release keeper's step. */
export const QUICK_CHAIN: readonly Stage[] = ["build", "review", "ship"];

/**
 * The steps one row lists (seat-threads-by-role). A quick fix runs Build, Review and Ship. Any other piece of work
 * runs Spec to Ship, and adds Design only once a UX designer's thread has worked on it, because only work with
 * screens has a prototype.
 */
export function chainOf(options: { readonly quick: boolean; readonly designed: boolean }): readonly Stage[] {
  if (options.quick) return QUICK_CHAIN;
  return STAGES.filter((stage) => stage !== "design" || options.designed);
}

/** The stage after this one in a chain (all six by default), or undefined at the end. */
export function nextStage(stage: Stage, chain: readonly Stage[] = STAGES): Stage | undefined {
  const at = chain.indexOf(stage);
  return at < 0 ? undefined : chain.at(at + 1);
}

/** The role whose teammate does each stage, for "Waiting for a Reviewer". */
const STAGE_ROLES: ReadonlyMap<Stage, string> = new Map<Stage, string>([
  ["design", "UX designer"],
  ["spec", "Spec writer"],
  ["build", "Builder"],
  ["review", "Reviewer"],
  ["qa", "QA tester"],
  ["ship", "Release keeper"],
]);

/** "Waiting for a Reviewer": what a row says between two steps, before a teammate with the next role starts. */
export const waitingForWords = (stage: Stage): string =>
  `Waiting for a ${STAGE_ROLES.get(stage) ?? stageWord(stage)}`;

/**
 * A feature's name in words: "role-seating" reads "Role seating". The name is what the work was called in its
 * `Feature:` line, often a branch-style word. The Threads panel's row and the Chat lines about the work both use it.
 */
export function readableName(name: string): string {
  const words = name.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
