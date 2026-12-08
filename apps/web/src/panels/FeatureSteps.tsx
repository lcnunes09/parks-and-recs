import { stageWord, type FeatureView, type Stage } from "@parks-and-recs/core";
import { stepWords, type StepTone } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

/** A mark with each tone, so a step never relies on colour alone. */
const MARK: ReadonlyMap<StepTone, string> = new Map<StepTone, string>([
  ["done", "✓"],
  ["now", "●"],
  ["ready", "◌"],
  ["todo", "–"],
]);

/** One step of a feature: a mark and the words ("Iris done", "Leo working", "Ready for Leo", "Not yet"). */
export function StepChip({
  feature,
  stage,
  rows,
  withStage = false,
}: {
  readonly feature: FeatureView;
  readonly stage: Stage;
  readonly rows: readonly AgentRow[];
  /** Name the stage in the chip too (Projects cards, where there is no column heading). */
  readonly withStage?: boolean;
}) {
  const { tone, text } = stepWords(feature, stage, rows);
  return (
    <span className={`step ${tone}`}>
      <span aria-hidden="true">{MARK.get(tone)}</span>
      {withStage ? `${stageWord(stage)}: ${text}` : text}
    </span>
  );
}

/** The steps this row has (a quick fix has three), for a card. */
export function Steps({
  feature,
  rows,
}: {
  readonly feature: FeatureView;
  readonly rows: readonly AgentRow[];
}) {
  return (
    <span className="steps">
      {feature.steps.map(({ stage }) => (
        <StepChip key={stage} feature={feature} stage={stage} rows={rows} withStage />
      ))}
    </span>
  );
}
