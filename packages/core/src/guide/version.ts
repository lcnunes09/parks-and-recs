/*
 * The version of the Parks & Recs guide (docs/working-with-parks-and-recs.md) and the list of what changed in each.
 * Pure data, no file or network access. The guide, the copy-this block and a project's own instructions all name this
 * one number, so a project can tell when it is behind.
 */

/** Where the guide lives. Public and the same for everyone. */
export const GUIDE_URL =
  "https://github.com/lcnunes09/parks-and-recs/blob/main/docs/working-with-parks-and-recs.md";

/** One whole number. Raise it by one whenever the guide's rules change. */
export const GUIDE_VERSION = 3;

export interface GuideChange {
  readonly version: number;
  /** What changed, in plain words. */
  readonly summary: string;
  /** What a project does about it. */
  readonly projectDoes: string;
}

/** Oldest first; the versions rise by one and the last equals GUIDE_VERSION. */
export const GUIDE_CHANGES: readonly GuideChange[] = [
  {
    version: 1,
    summary:
      "First version: one guide for any project, a block to copy, a way to adopt it without overwriting, and six new shared rules (ask for a release, keep the command help complete, follow the guide version, and the three privacy and safety rules).",
    projectDoes:
      "Run the adoption steps, then add the block to the project's instructions once the owner agrees.",
  },
  {
    version: 2,
    summary:
      "Five lean token habits added to the shared rules: start each separate task in a new thread, use the lightest approved model, give wide searches and long logs to a helper, search before reading, and match effort to the task.",
    projectDoes: "Replace the rules in the project's instructions with the new block, once the owner agrees.",
  },
  {
    version: 3,
    summary:
      "The guide has a Technical standards section: Conventional Commits for commit messages and pull request titles, the other standards in one line each, and how to raise differences. The shared rules gain one pointer line, and the two green-checks lines are joined into one.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, and report any difference from the standards as a conflict.",
  },
];

/** The first line of the copy-this block: the version a project follows, and where to read the guide. */
export const guideVersionLine = (): string => `Parks & Recs guide, version ${GUIDE_VERSION}  (${GUIDE_URL})`;
