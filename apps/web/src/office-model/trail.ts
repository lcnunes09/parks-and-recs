import { modelWords, stageWord, type FeatureView, type Stage } from "@parks-and-recs/core";
import { nameOrId, type Named } from "./names.ts";
import { roleNameFor } from "./queue.ts";

/** What the trail needs of a teammate's row: its id and names. */
type Who = Named & { readonly agentId: string };

/** One step of a row's trail: its label first, then the role, teammate and model of the thread that did it. */
export interface TrailStep {
  readonly stage: Stage;
  /** The step's name: Design, Spec, Build, Review, QA or Ship. */
  readonly label: string;
  /** Absent for a step nobody has done yet. */
  readonly role?: string;
  readonly teammate?: string;
  readonly model?: string;
  readonly working: boolean;
}

/** The trail of a row: each of its steps in order, with the step label added (work-pipeline: The trail). */
export function trailOf(feature: FeatureView, rows: readonly Who[]): TrailStep[] {
  return feature.steps.map((step) => {
    const label = stageWord(step.stage);
    if (!step.seen || step.teammate === undefined) return { stage: step.stage, label, working: step.working };
    const holder = rows.find((row) => row.agentId === step.teammate);
    return {
      stage: step.stage,
      label,
      role: roleNameFor(step.teammate, rows),
      teammate: nameOrId(holder, step.teammate),
      ...(step.model !== undefined ? { model: modelWords(step.model) } : {}),
      working: step.working,
    };
  });
}
