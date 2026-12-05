import type { RunsIn } from "@parks-and-recs/core";

const FAMILIES: ReadonlyMap<string, string> = new Map([
  ["opus", "Opus"],
  ["sonnet", "Sonnet"],
  ["haiku", "Haiku"],
  ["fable", "Fable"],
]);

const NUMBER = /^\d{1,2}$/;
const DATE = /^\d{8}$/;

/**
 * A model id in plain words: "claude-opus-5" → "Opus 5", "claude-fable-5-2" → "Fable 5.2". Ids take the
 * shape "claude-<family>-<major>[-<minor>][-<yyyymmdd>]". A family this table does not know, or any other
 * id, is shown as it is: the office never guesses which model ran.
 */
export function modelWords(id: string): string {
  const [maker, name = "", major = "", ...rest] = id.split("-");
  const family = FAMILIES.get(name);
  const minor = rest[0] !== undefined && NUMBER.test(rest[0]) ? rest.shift() : undefined;
  const tailOk = rest.length === 0 || (rest.length === 1 && DATE.test(rest[0] ?? ""));
  if (maker !== "claude" || family === undefined || !NUMBER.test(major) || !tailOk) return id;
  return `${family} ${major}${minor === undefined ? "" : `.${minor}`}`;
}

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
