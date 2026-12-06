import type { RunsIn } from "@parks-and-recs/core";

/** A model id in plain words; the rule and the words live in core, so every part of the office agrees. */
export { modelWords } from "@parks-and-recs/core";

const RUNS_IN_WORDS: ReadonlyMap<RunsIn, string> = new Map([
  ["terminal", "In your terminal"],
  ["desktop", "In the desktop app"],
  ["editor", "In your editor"],
  ["cloud", "In the cloud"],
  ["remote-control", "Through Remote Control"],
]);

/** Where a session runs, in plain words (spec: "Where the work comes from"). */
export function runsInWords(place: RunsIn): string {
  return RUNS_IN_WORDS.get(place) ?? place;
}
