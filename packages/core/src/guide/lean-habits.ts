/*
 * The five lean token habits (change `lean-token-use`): the last five lines of the standing rules, and the cap on the
 * whole list. They live here once so the rules, the explanation page and the tests all read the same words.
 */

/** The most lines the standing rules may hold in total (all rules, not only the habits). */
export const MAX_STANDING_RULES = 18;

export const LEAN_HABITS: readonly string[] = [
  "Start each separate task in a new thread. When a thread has finished its task, do not carry on into unrelated work in it.",
  "Use the lightest model the owner has approved for the job: routine edits, lookups and writing on the lighter models, and the strongest model only for design, review and risky work. If that model is not already approved, ask the owner first.",
  "Give wide searches, long test runs and long logs to a helper, so only a short summary comes back to the main thread.",
  "Search first, then read only the part of a file you need, not the whole file.",
  "Use low effort for mechanical tasks and keep high effort for planning and hard problems.",
];
