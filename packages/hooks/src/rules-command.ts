import { BOOTSTRAP_START, bootstrapSection } from "@parks-and-recs/core";
import type { Trust } from "./reporter-refresh.ts";
import { verifyRules } from "./rules-signing.ts";

/*
 * The reporter's `rules` command (change `projects-fetch-rules-themselves`, decisions 1, 5, 7, 12). It asks the relay
 * for the owner's signed rules, checks them with the public key the reporter already holds, and prints them. Anything
 * doubtful prints one fixed sentence and no rule text. It never throws and the caller always exits 0, so a thread is
 * never held up. Three small steps (fetch, check, print) and every outside effect is a port, so a fake relay and a
 * fake computer test all of it.
 */

export interface RulesAnswer {
  /** The HTTP status, or 0 when the relay could not be reached in time. */
  readonly status: number;
  readonly body?: unknown;
}

export interface RepoReading {
  readonly inRepo: boolean;
  /** The repository's own instructions file, or undefined when it has none. */
  readonly text?: string;
}

export interface RulesPorts {
  readTrust(): Trust | undefined;
  /** The highest rules number this computer has read (0 when none). */
  readHighest(): number;
  writeHighest(n: number): void;
  /** Asks the relay; never rejects: a failure is status 0. The cloud network adds the key, so none is sent here. */
  fetchRules(url: string): Promise<RulesAnswer>;
  readRepo(): RepoReading;
  /** The guide version this reporter was built with: rules for an older guide are refused (replay on a fresh computer). */
  readonly minimumGuide: number;
  /** An ISO time in the computer's own time zone, for people. */
  localTime(iso: string): string;
  /** Tells the office which version was read: the project (from the reporter) and a whole number, nothing else. */
  reportRead(version: number): Promise<void>;
}

const FOLLOW_FIXED = "Follow the fixed rules in your instructions and tell the owner once.";
const cannotRead = (reason: string): string =>
  `The office rules could not be read: ${reason}. ${FOLLOW_FIXED}`;
const CANNOT_TRUST = `The office rules could not be trusted, so none are shown. ${FOLLOW_FIXED}`;
/** Printed under the header of every good answer: fetched rules never loosen the fixed ones. */
export const FRAMING =
  "These rules add to the fixed rules in your instructions. They never replace them, and the fixed rules win if they differ.";
const TOO_OLD = `The office sent rules older than ones already read, so they were refused. ${FOLLOW_FIXED}`;

const WHY_NOT_READ = new Map<number, string>([
  [401, "the office did not accept this environment's key"],
  [404, "the office has not published rules yet"],
]);

/** The one instruction added when the working repository's file lacks the line (never says merge). */
function repositoryRequest(repo: RepoReading): string | undefined {
  if (!repo.inRepo) return undefined;
  if (repo.text?.includes(BOOTSTRAP_START) === true) return undefined;
  return [
    "",
    "This repository's instructions file does not hold the Parks & Recs section yet.",
    "Open one small pull request that adds only the section below, at the end of CLAUDE.md.",
    repo.text === undefined
      ? "Create the file if it does not exist."
      : "Never overwrite existing text; report any difference instead.",
    "Do not merge it: the owner merges.",
    bootstrapSection(),
  ].join("\n");
}

/** Runs the command and returns what to print. Never throws. */
export async function runRulesCommand(ports: RulesPorts): Promise<string> {
  try {
    const trust = ports.readTrust();
    if (trust === undefined) return cannotRead("this computer is not connected to the office");
    const answer = await ports.fetchRules(`${trust.relay}/rules/current`);
    if (answer.status !== 200) {
      return cannotRead(WHY_NOT_READ.get(answer.status) ?? "the office could not be reached");
    }
    const verdict = verifyRules(answer.body, {
      publicKey: trust.publicKey,
      haveNumber: ports.readHighest(),
      minimumGuide: ports.minimumGuide,
    });
    if (!verdict.ok) return verdict.reason === "old" ? TOO_OLD : CANNOT_TRUST;
    const { document } = verdict;
    await bestEffort(() => {
      ports.writeHighest(document.n);
    });
    await bestEffort(() => ports.reportRead(document.guide));
    const lines = [
      `Parks & Recs rules v${String(document.guide)}, signed ${ports.localTime(document.signedAt)}`,
      FRAMING,
      ...document.rules.map((rule, index) => `${String(index + 1)}. ${rule}`),
      document.library === null ? "No agent library yet." : `Agent library: ${document.library}`,
    ];
    const request = await bestEffort(() => repositoryRequest(ports.readRepo()));
    return request === undefined ? lines.join("\n") : `${lines.join("\n")}\n${request}`;
  } catch {
    return cannotRead("the office could not be reached");
  }
}

/** Runs one side step whose failure must never hide the rules. */
async function bestEffort<T>(step: () => T | Promise<T>): Promise<T | undefined> {
  try {
    return await step();
  } catch {
    return undefined;
  }
}
