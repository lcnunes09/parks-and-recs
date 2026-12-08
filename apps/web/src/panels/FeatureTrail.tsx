import type { FeatureView } from "@parks-and-recs/core";
import { trailOf } from "../office-model/trail.ts";
import type { AgentRow } from "../store/office-store.ts";

/** A row's trail: each step with its label first, then who did it and on which model (work-pipeline: The trail). */
export function FeatureTrail({
  feature,
  rows,
}: {
  readonly feature: FeatureView;
  readonly rows: readonly AgentRow[];
}) {
  return (
    <ol className="trail" aria-label={`Trail of ${feature.name}`}>
      {trailOf(feature, rows).map((step) => (
        <li key={step.stage}>
          {[
            step.label,
            ...(step.teammate === undefined
              ? ["not yet"]
              : [step.role, step.teammate, step.model, step.working ? "working" : undefined]),
          ]
            .filter((part) => part !== undefined)
            .join(" · ")}
        </li>
      ))}
    </ol>
  );
}
