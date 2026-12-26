/**
 * The three pieces of a project's connection to Rosa's release door, as one small pure function. The refusal a
 * thread reads, the connect card and the Connections line all take their words from here, so they cannot drift apart.
 */

export type PieceState = "ok" | "missing" | "unknown";

/** Why a project is not connected, as a code (never free text, so nothing a thread wrote can reach a screen). */
export type MissingPiece = "not-connected" | "not-installed" | "not-listed" | "no-rule" | "rule-skippable";

/** What one read-only look at GitHub found for a project. Left out when the office could not look. */
export interface ProjectReads {
  /** Rosa's GitHub App is installed on the project. */
  readonly installed: boolean;
  /** The main line has a rule that needs a pull request. */
  readonly requiresPullRequest: boolean;
  /** Rosa's App is on that rule's skip list (must be false). */
  readonly appCanBypass: boolean;
}

export interface ConnectionPieces {
  readonly list: PieceState;
  readonly installed: PieceState;
  readonly rule: PieceState;
  /** The first piece the owner (or the office) must deal with; nothing when all three are in place. */
  readonly missing: MissingPiece | undefined;
}

/**
 * `listed` is whether the project is on the release list; `reads` is what GitHub said, if the office could ask.
 * The one step only the owner can do (the App install) is named before the steps the office does by itself.
 * A rule can only be read once the App is installed, so before that it reads as unknown.
 */
export function connectionPieces(listed: boolean, reads?: ProjectReads): ConnectionPieces {
  const installed: PieceState = reads === undefined ? "unknown" : reads.installed ? "ok" : "missing";
  const rule: PieceState =
    reads === undefined || !reads.installed
      ? "unknown"
      : reads.requiresPullRequest && !reads.appCanBypass
        ? "ok"
        : "missing";
  const list: PieceState = listed ? "ok" : "missing";
  return { list, installed, rule, missing: firstMissing(list, installed, rule, reads) };
}

function firstMissing(
  list: PieceState,
  installed: PieceState,
  rule: PieceState,
  reads: ProjectReads | undefined,
): MissingPiece | undefined {
  if (installed === "missing") return "not-installed";
  // Off the list and the office has not looked at GitHub yet: say only that the project is not connected,
  // never that something is being added, which nothing does until the install is seen.
  if (list === "missing" && installed === "unknown") return "not-connected";
  if (list === "missing") return "not-listed";
  if (rule === "missing") return reads?.appCanBypass === true ? "rule-skippable" : "no-rule";
  return undefined;
}

/** What the asking thread reads, in plain words. Fixed sentences only: no key, token or path can reach it. */
export function refusalWords(code: MissingPiece): string {
  switch (code) {
    case "not-connected":
      return "this project is not connected yet; the owner installs Rosa's App on it first";
    case "not-installed":
      return "the owner needs to install Rosa's App on this project; the office does the rest after that";
    case "not-listed":
      return "the office is adding this project to the release list";
    case "no-rule":
      return "the office is setting the main-line rule that needs a pull request";
    case "rule-skippable":
      return "the main-line rule lets Rosa's App skip it; the owner needs to remove the App from its skip list";
  }
}
