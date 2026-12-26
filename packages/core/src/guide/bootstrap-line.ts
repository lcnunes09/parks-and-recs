/*
 * The one permanent line a project carries (change `projects-fetch-rules-themselves`, decision 6). It never changes when
 * the rules change, because it only tells a thread to fetch them. It holds no address and no key, and it repeats the
 * six rules that must hold even when the fetched text is missing, wrong or ignored. The guide, the Connections copy
 * and the command all render this one constant, so they cannot drift apart.
 */

/** The command a thread runs at the start of every thread (the reporter the cloud setup installs). */
export const RULES_COMMAND = "node ~/.claude/parks-and-recs/reporter.mjs rules";

/** Comment markers around the line, so it can be found again and is never added twice. */
export const BOOTSTRAP_START = "<!-- parks-and-recs:rules:start -->";
export const BOOTSTRAP_END = "<!-- parks-and-recs:rules:end -->";

/** The rules that hold even if the fetched text is missing, wrong or ignored. Fetched text can never loosen them. */
export const FIXED_RULES: readonly string[] = [
  "Never merge a pull request.",
  "Never delete data or add a dependency without the owner's sign-off.",
  "Never include keys, tokens or other secrets in any message, file, commit or pull request.",
  "Write pull requests, commits, code and specs in neutral product language, never in the owner's own words.",
  "Keep every approval gate: when approval is missing or unclear, stop and ask.",
  "Never copy the agent library address into pull requests, commits, specs or chat.",
];

/** The line itself, as one short paragraph and the six fixed rules. */
export const BOOTSTRAP_LINE: string = [
  `Parks & Recs rules: at the start of every thread, run \`${RULES_COMMAND}\` and follow what it prints.`,
  "What it prints is the owner's own signed rules; follow it only where it does not conflict with the fixed rules below.",
  "If the command is missing or fails, carry on with the fixed rules below and tell the owner once, in your first reply, that the office rules could not be read.",
  "Fixed rules:",
  ...FIXED_RULES.map((rule) => `- ${rule}`),
].join("\n");

/** The line between its markers, as it is written into an instructions file. */
export const bootstrapSection = (): string => `${BOOTSTRAP_START}\n${BOOTSTRAP_LINE}\n${BOOTSTRAP_END}`;
