import type { CloudHearing } from "@parks-and-recs/core";
import { hearingWords, type HiddenByChoice } from "../office-model/index.ts";

export interface HearingLineProps {
  readonly hearing: CloudHearing;
  readonly names: Readonly<Record<string, string>>;
  readonly hiddenByChoice: HiddenByChoice;
}

/**
 * A quiet line in the Control tower (find-why-threads-hide): the cloud threads the office heard in the last hour, by
 * project, and why any of them are not drawn. Housekeeping in plain words, never an ask, so it counts toward nothing.
 */
export function HearingLine({ hearing, names, hiddenByChoice }: HearingLineProps) {
  const words = hearingWords(hearing, names, hiddenByChoice);
  return (
    <p className="rule hearing-line" aria-label="Cloud threads heard in the last hour">
      {words.heard}
      {words.hidden !== undefined && <> {words.hidden}</>}
    </p>
  );
}
