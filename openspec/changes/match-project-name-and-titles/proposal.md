# Proposal: Match a thread to its project's name and show a title that exists

## Why

In the owner's other cloud project, the Threads panel shows one group called "ng-cli", although no project has that
name, and a Reviewer thread reads "Needs fixing: no title", although the thread has a proper title in the app.
Both come from how the office learns names, not from anything the project did wrong.

What a trace showed (2026-12-24, from the code and the owner's two screenshots; the project's own instructions, its
first messages and the live relay data could not be read from here). The owner confirms the repository is called
next-game, so the name does not come from the repository. An earlier version of this proposal assumed it did; that
was wrong. What the code allows:

- **Where "ng-cli" can come from.** A repository or folder name is used first (`project-name.ts`; a checkout here has
  a plain `https://github.com/<owner>/<repo>` origin, which would give "next-game"). Only when that gives nothing
  (the session starts in a plain home folder, or in one holding several repositories) does the office use the name
  the thread itself states: a `Project:` line in its first message, or the end of its title in square brackets
  (`projectOfSession`). The shared rules ask the starter to write "Project: <project name>" and give no example of
  the right name, so a starter may write an abbreviation or the name of the project's command line tool. This is
  the only code path that can put a name nobody chose on a group, and the first stated name sticks for the thread.
  Which of the two (and which text) was written is not verified; one read-only command on the owner's computer
  tells (task 1.1). Nothing else names a project: not the roster, not a saved choice (those only rename what the
  owner types), and the relay passes the name through.
- **Why renaming does not fix it.** A name the owner gives from a project card must not equal the name another project
  already shows ("taken"). Older work of the same project is already shown as "next-game", so "ng-cli" cannot be
  renamed to it, and two groups for one project stay.
- **Why the title is missing.** The office cannot read a cloud thread's title from the app (the app refuses, 403).
  It learns a title only from a `Thread title: "..."` line in the thread's first message (rules version 6 and later).
  The Reviewer row evidently carries a stated project and a role but no title line, which fits a project still
  holding an older rules block (version 5 added `Project:`, version 6 added the title line).
- **Which version is current.** Shared rules and guide are at version 7; the owner's computer is on release 0.22.0
  (the program). These are two separate numbers. A cloud project is current when its pasted block says version 7.

## What Changes

- **A project can be shown under another project's name.** From a project's card the owner can choose "Show under
  <other project>" (for example "ng-cli" under "next-game"). The two then count as one project everywhere: one
  group in the Threads panel, one card, one set of counts. Nothing the agents report changes, and the choice can be
  undone. This replaces the dead end of "taken" for the case where the owner means the same project.
- **The rule names the project exactly.** The shared rules (guide version 8) say the `Project:` value is the
  project's own name as the owner knows it, taken from its instructions, never an abbreviation, a command line
  tool's name or a repository nickname; the copy-this block shows the place to write that name once.
- **A title that exists in words.** When a row has no title but has a role and a feature, the row shows
  "<Role>: <feature in words>" (for example "Reviewer: review pr 401") in place of the empty "no title". The quiet
  "Needs fixing" line stays, so the owner still knows the title was not read, and the word that makes it clear is
  that the title is a stand-in.
- **Connections names the rules version a project follows.** Where a thread of a cloud project reports the guide
  version, the card says which version and whether it is current (8), and lists the projects behind.

## Out of scope

- Reading a cloud thread's title from the app (refused today; a stored owner key is a separate proposal).
- Letting pasted text rename a repository project. A stated name still never replaces a repository name.
- Changing how roles or features are read.

## Capabilities

### Modified Capabilities

- `agent-state`: a project shown under another project's name.
- `guide-starting-threads`: the exact-name wording and guide version 8.
- `office-view`: the "Show under" choice, the stand-in title, the version words in Connections.

## Impact

- One small saved setting (project key to the key it is shown under), kept like the names the owner gives projects
  and told to every open window. No new data leaves the computer, no tokens, no dependency.
- After merge the owner runs `parks-update`. Her next-game project needs the version 8 rules block pasted once (the
  card's Copy button) with its own name written in the Project line, so new threads carry the right name and the title line.

## Sign-off points

- **Merge, not rename.** "Show under" joins two groups. Recommended: yes. Alternative: let a stated `Project:` line
  beat a repository name when it matches a project the office already knows; this is riskier because pasted text
  could then move threads between projects.
- **Stand-in title from role and feature.** Recommended: yes, with the quiet line kept. Alternative: keep "no title".
- **Connections version words.** Recommended: yes.
- **Exact-name rule (guide version 8).** Recommended: yes; it removes the cause at the source.
