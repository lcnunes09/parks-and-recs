import { looksLikeSecret } from "@parks-and-recs/core";
import { connectionPieces } from "./connection-pieces.ts";
import type { ReleaseFacts } from "./github-port.ts";

/** What the owner (or Rosa's proposal) asks to release. */
export interface ReleaseAsk {
  readonly version: string;
  readonly notes: string;
  /** Pull requests the owner said must go in first. */
  readonly mustGoFirst: readonly number[];
}

/** One check's answer. `ok` is false both when the answer is "no" and when it cannot be answered. */
export interface CheckResult {
  readonly id: string;
  readonly ok: boolean;
  /** Plain words for the card. */
  readonly reason: string;
}

type Check = (facts: ReleaseFacts, ask: ReleaseAsk) => CheckResult;

const result = (id: string, ok: boolean, reason: string): CheckResult => ({ id, ok, reason });

/** Plain `vMAJOR.MINOR.PATCH`. Any other style (or anything with odd characters) is refused. */
export const VERSION_STYLE = /^v\d{1,4}\.\d{1,4}\.\d{1,4}$/;

/** Tells which connection step is missing; empty when the project is connected. */
export function missingStep(facts: ReleaseFacts): string {
  // The same function the refusal and the Connections line use, so the three always agree on what is missing.
  switch (connectionPieces(true, facts).missing) {
    case "not-installed":
      return "Grant Rosa's GitHub App access to this project.";
    case "no-rule":
      return "Set a rule on the main line that needs a pull request.";
    case "rule-skippable":
      return "Rosa's App must not be allowed to skip the main-line rule.";
    default:
      return "";
  }
}

/** Each check is its own small function, so a new rule is added to the list without editing the others. */
const CHECKS: readonly Check[] = [
  (facts) => {
    const missing = missingStep(facts);
    return result(
      "connected",
      missing === "",
      missing || "Rosa's access and the main-line rule are in place.",
    );
  },
  (facts) =>
    result(
      "main-green",
      facts.mainChecks === "green",
      facts.mainChecks === "green"
        ? "The main line passes its required checks."
        : `The main line's checks are ${facts.mainChecks}; a release on a red or unknown line could ship a broken version.`,
    ),
  (facts, ask) => {
    const open = new Set(facts.openPulls);
    const waiting = [...new Set([...facts.openBlockers, ...ask.mustGoFirst.filter((n) => open.has(n))])];
    return result(
      "blockers",
      waiting.length === 0,
      waiting.length === 0
        ? "Nothing is waiting to go in first."
        : `Still open and must go in first: ${waiting.map((n) => `#${String(n)}`).join(", ")}.`,
    );
  },
  (facts) =>
    result(
      "new-changes",
      facts.commitsSinceLastTag > 0,
      facts.commitsSinceLastTag > 0
        ? "There are changes since the last release."
        : "Nothing has changed since the last release.",
    ),
  (facts, ask) => {
    const styled = VERSION_STYLE.test(ask.version);
    const free = !facts.existingTags.includes(ask.version);
    return result(
      "new-version",
      styled && free,
      !styled
        ? `${ask.version.slice(0, 40)} is not in the usual style (like v1.2.3).`
        : free
          ? "The version is new."
          : `${ask.version} already exists.`,
    );
  },
  (_facts, ask) => {
    const empty = ask.notes.trim() === "";
    const secret = looksLikeSecret(withoutPullLinks(ask.notes));
    return result(
      "notes",
      !empty && !secret,
      empty
        ? "The notes are empty."
        : secret
          ? "The notes contain something that looks like a key or password."
          : "The notes are ready.",
    );
  },
];

/** A pull request link as the notes write it: https://github.com/owner/repo/pull/123. */
const PULL_LINK = /https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull\/(\d+)/g;

/**
 * Notes are full of links to merged pull requests. Their owner/repo/number runs look like one long random token to
 * the secret detector, so a well-formed link is replaced by its number first. A link whose owner or repo itself looks
 * like a secret is left alone, so the check stays strict.
 */
export function withoutPullLinks(notes: string): string {
  return notes.replace(PULL_LINK, (link, owner: string, repo: string, number: string) =>
    looksLikeSecret(owner) || looksLikeSecret(repo) ? link : `pull ${number}`,
  );
}

export const runChecks = (facts: ReleaseFacts, ask: ReleaseAsk): CheckResult[] =>
  CHECKS.map((check) => check(facts, ask));

export const failures = (results: readonly CheckResult[]): CheckResult[] => results.filter((r) => !r.ok);

/** A suggestion only; the owner's request overrides it. fix = patch, feat = minor, breaking (`!`) = major. */
export function proposeVersion(lastTag: string | undefined, kinds: readonly string[]): string {
  const match = lastTag === undefined ? null : /^v(\d+)\.(\d+)\.(\d+)$/.exec(lastTag);
  if (match === null) return "v0.1.0";
  const [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (kinds.some((k) => k.endsWith("!"))) return `v${String(major + 1)}.0.0`;
  if (kinds.includes("feat")) return `v${String(major)}.${String(minor + 1)}.0`;
  return `v${String(major)}.${String(minor)}.${String(patch + 1)}`;
}
