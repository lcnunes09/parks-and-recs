/*
 * The version of the Parks & Recs guide (docs/working-with-parks-and-recs.md) and the list of what changed in each.
 * Pure data, no file or network access. The guide, the copy-this block and a project's own instructions all name this
 * one number, so a project can tell when it is behind.
 */

/** Where the guide lives. Public and the same for everyone. */
export const GUIDE_URL =
  "https://github.com/lcnunes09/parks-and-recs/blob/main/docs/working-with-parks-and-recs.md";

/** One whole number. Raise it by one whenever the guide's rules change. */
export const GUIDE_VERSION = 10;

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
  {
    version: 4,
    summary:
      "The first shared rule lists the eight roles, says Generalist is the answer when unsure and says a thread started from the owner's message relies on its title tag. The guide's Starting a thread section gains a role table, and two new sections explain the project name and the owner's default model. The model rule now points to a Default model line in the block.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, and fill in the Default model line.",
  },
  {
    version: 5,
    summary:
      "The first shared rule adds a Project line beside the Role and Feature lines, and says a thread started from the owner's message ends its title with the project name in square brackets. The office uses the stated name for work that has no repository, so it no longer shows under Other work.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, and keep the Default model line.",
  },
  {
    version: 6,
    summary:
      "The first shared rule asks for a `Thread title: \"<the title>\"` line beside the Role, Feature and Project lines, so the office can show the thread's title. The guide says a thread started from the owner's message has no place for the lines.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, and keep the Default model line.",
  },
  {
    version: 7,
    summary:
      "The shared rules gain one line about the owner's agent library: when the owner names an agent, or the role is not one of the eight, a thread reads the agent's rules from the library address in its instructions and adds an `Agent: <name>@<version>` top line, or carries on as the plain role if it cannot read it, and never copies the address into pull requests, commits, specs or chat. The two green-checks lines are one line again, so the block stays at 18 lines. The address is not in this guide; the owner's copy from Connections adds it as one last line.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, keep the Default model line and add the Agent library line from the owner's copy.",
  },
  {
    version: 8,
    summary:
      "The first shared rule says the project name in the Project line, and in the square brackets at the end of a title, is the project's own name as the owner knows it, written once in the project's instructions, and never an abbreviation, a command line tool's name or a repository nickname. This stops a second, unknown project from appearing in the office for the same work.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, write the project's own name once in the instructions, keep the Default model line and the Agent library line.",
  },
  {
    version: 9,
    summary:
      "Local sessions now name their own branch. The one pointer line in the shared rules also says branches are named `<type>/<topic>`, that a session running on the owner's own computer is local even when the app names a branch for it and so creates its own `<type>/<topic>` branch instead of reusing the app's name, and that only a cloud thread keeps the name the app gave it. The guide's Starting a thread section says the same once, in place of two separate bullets. The block stays at 18 lines.",
    projectDoes:
      "Replace the rules in the project's instructions with the new block, once the owner agrees, keep the Default model line and the Agent library line.",
  },
  {
    version: 10,
    summary:
      "A project can carry one permanent line instead of the 18-line block. The line tells a thread to run the reporter's `rules` command at the start of every thread and follow the owner's signed rules it prints, and holds the six rules that must hold even if the command fails: never merge, never delete data or add a dependency without sign-off, never include secrets, neutral product language, keep every approval gate and never copy the library address. The line holds no address and no key and never changes when the rules change. The cloud setup places it automatically, and a thread opens one small pull request for a repository that lacks it. The rules themselves are unchanged, so the block stays at 18 lines.",
    projectDoes:
      "Nothing is required: a project on the old block keeps working. To stop pasting, replace the block with the one line, once; after that nothing needs repeating when the rules change.",
  },
];

/** The first line of the copy-this block: the version a project follows, and where to read the guide. */
export const guideVersionLine = (): string => `Parks & Recs guide, version ${GUIDE_VERSION}  (${GUIDE_URL})`;
