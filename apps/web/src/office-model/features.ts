import { approvalWords, stageTeammates, stageWord, type FeatureView, type Stage } from "@parks-and-recs/core";
import { nameOrId, type Named } from "./names.ts";

/** What the words need of a row: its id and name. */
type Who = Named & { readonly agentId: string };

const nameFor = (rows: readonly Who[], agentId: string): string =>
  nameOrId(
    rows.find((row) => row.agentId === agentId),
    agentId,
  );

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** One thing a feature waits on you for: a stage that is finished and needs your tap. */
export interface FeatureAsk {
  readonly project: string;
  readonly feature: string;
  readonly stage: Stage;
  /** The teammate who did the stage, so "Show me" can open their card. */
  readonly agentId?: string;
  readonly words: string;
  /** The button's words: "Approve the proposal". */
  readonly button: string;
  /** Whether the row may show the button: never on a step with a pull request, which its merge approves. */
  readonly approvable: boolean;
  /** The step's pull request, for the row's link when there is no button. */
  readonly pullRequest?: string;
}

const FINISHED: ReadonlyMap<Stage, string> = new Map<Stage, string>([
  ["design", "the prototype"],
  ["spec", "the proposal"],
  ["build", "the build"],
  ["review", "the review"],
  ["qa", "the test result"],
]);

/** Every feature that waits for your approval, in the board's order (project, then name). */
export function featureAsks(features: readonly FeatureView[], rows: readonly Who[]): FeatureAsk[] {
  const asks: FeatureAsk[] = [];
  for (const feature of features) {
    const stage = feature.waiting;
    if (stage === undefined || stage === "ship") continue;
    const agentId = feature.steps.find((step) => step.stage === stage)?.teammate;
    const who = agentId === undefined ? "Someone" : nameFor(rows, agentId);
    const pullRequest = feature.steps.find((step) => step.stage === stage)?.pullRequest;
    asks.push({
      project: feature.project,
      feature: feature.name,
      stage,
      ...(agentId !== undefined ? { agentId } : {}),
      words: `${who} finished ${FINISHED.get(stage) ?? stageWord(stage)} for ${feature.name}`,
      button: capital(approvalWords(stage)),
      approvable: feature.canApprove !== false,
      ...(pullRequest !== undefined ? { pullRequest } : {}),
    });
  }
  return asks;
}

/** "Ready for Leo": the first teammate of the stage who is on the team, else the stage's own name. */
export function readyWords(stage: Stage, rows: readonly Who[]): string {
  const id = stageTeammates(stage).find((candidate) => rows.some((row) => row.agentId === candidate));
  return `Ready for ${id === undefined ? stageWord(stage) : nameFor(rows, id)}`;
}

export type StepTone = "done" | "now" | "ready" | "todo";

/** One step of a feature in words and a tone (the page also draws a mark, so colour never carries it alone). */
export function stepWords(
  feature: FeatureView,
  stage: Stage,
  rows: readonly Who[],
): { readonly tone: StepTone; readonly text: string } {
  const step = feature.steps.find((s) => s.stage === stage);
  if (step?.seen === true && step.teammate !== undefined) {
    const who = nameFor(rows, step.teammate);
    return step.working ? { tone: "now", text: `${who} working` } : { tone: "done", text: `${who} done` };
  }
  if (feature.readyFor === stage) return { tone: "ready", text: readyWords(stage, rows) };
  return { tone: "todo", text: "Not yet" };
}
