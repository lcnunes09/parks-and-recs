/*
 * The five lean token habits (change `lean-token-use`): the last five lines of the standing rules, and the cap on the
 * whole list. They live here once so the rules, the explanation page and the tests all read the same words.
 */

/** The most lines the standing rules may hold in total (all rules, not only the habits). */
export const MAX_STANDING_RULES = 18;

export const LEAN_HABITS: readonly string[] = [
  "Start each separate task in a new thread. When a thread has finished its task, do not carry on into unrelated work in it.",
  "Run every thread on the default model named on the `Default model:` line (if it says none, ask the owner once and record the answer there). Use a lighter model for routine edits, lookups and writing, and a stronger one only for design, review and risky work, and only with the owner's approval; never switch model silently.",
  "Give wide searches, long test runs and long logs to a helper, so only a short summary comes back to the main thread.",
  "Search first, then read only the part of a file you need, not the whole file.",
  "Use low effort for mechanical tasks and keep high effort for planning and hard problems.",
];
