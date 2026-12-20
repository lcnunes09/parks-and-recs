import type { CloudHearing } from "@parks-and-recs/core";
import { hearingWords, type HiddenByChoice } from "../office-model/index.ts";

export interface HearingLineProps {
  readonly hearing: CloudHearing;
  readonly names: Readonly<Record<string, string>>;
  readonly hiddenByChoice: HiddenByChoice;
  /** The office clock, in milliseconds, so "in 7 hours" follows it. */
  readonly now: number;
}

/**
 * A quiet line in the Control tower (find-why-threads-hide): the cloud threads the office heard in the last hour, by
 * project, and why any of them are not drawn. Housekeeping in plain words, never an ask, so it counts toward nothing.
 */
export function HearingLine({ hearing, names, hiddenByChoice, now }: HearingLineProps) {
  const words = hearingWords(hearing, names, hiddenByChoice, now);
  return (
    <div className="rule hearing-line" aria-label="Cloud threads heard in the last hour">
      <p>
        {words.heard}
        {words.hidden !== undefined && <> {words.hidden}</>}
      </p>
      {words.silent.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}
