# Proposal: Match a thread to its project's name and show a title that exists

## Why

In the owner's other cloud project, the Threads panel shows one group called "ng-cli", although no project has that
name, and a Reviewer thread reads "Needs fixing: no title", although the thread has a proper title in the app.
Both come from how the office learns names, not from anything the project did wrong.

What a trace showed (2026-12-24, from the code, the earlier traces and the owner's two screenshots; the project's own
instructions and the live relay data could not be read from here):

- **Where "ng-cli" comes from.** A cloud thread is named after the repository it works in: the last part of the
  checkout's origin address (`project-name.ts`). The group's name is therefore that repository's own name (or its
  folder's name). The `Project:` line and the title tag are, by an earlier decision, used only when the session
  reports no project at all, so a stated "next-game" can never replace a repository name.
- **Why renaming does not fix it.** A name the owner gives from a project card must not equal the name another project
  already shows ("taken"). Older work of the same project is already shown as "next-game", so "ng-cli" cannot be
  renamed to it, and two groups for one project stay.
- **Why the title is missing.** The office cannot read a cloud thread's title from the app (the app refuses, 403).
  It learns a title only from a `Thread title: "..."` line in the thread's first message, which exists only when the
  starter wrote it (shared rules, guide version 6 and later). A thread started by another thread, or by a project
  still holding an older rules block, has no such line even though the app shows its title.
- **Which version is current.** Shared rules and guide are at version 7; the owner's computer is on release 0.22.0
  (the program). These are two separate numbers. A cloud project is current when its pasted block says version 7.

## What Changes

- **A project can be shown under another project's name.** From a project's card the owner can choose "Show under
  <other project>" (for example "ng-cli" under "next-game"). The two then count as one project everywhere: one
  group in the Threads panel, one card, one set of counts. Nothing the agents report changes, and the choice can be
  undone. This replaces the dead end of "taken" for the case where the owner means the same project.
- **A title that exists in words.** When a row has no title but has a role and a feature, the row shows
  "<Role>: <feature in words>" (for example "Reviewer: review pr 401") in place of the empty "no title". The quiet
  "Needs fixing" line stays, so the owner still knows the title was not read, and the word that makes it clear is
  that the title is a stand-in.
- **Connections names the rules version a project follows.** Where a thread of a cloud project reports the guide
  version, the card says which version and whether it is current (7), and lists the projects behind.

## Out of scope

- Reading a cloud thread's title from the app (refused today; a stored owner key is a separate proposal).
- Letting pasted text rename a repository project. A stated name still never replaces a repository name.
- Changing how roles or features are read.

## Capabilities

### Modified Capabilities

- `agent-state`: a project shown under another project's name.
- `office-view`: the "Show under" choice, the stand-in title, the version words in Connections.

## Impact

- One small saved setting (project key to the key it is shown under), kept like the names the owner gives projects
  and told to every open window. No new data leaves the computer, no tokens, no dependency.
- After merge the owner runs `parks-update`. Her next-game project needs the version 7 rules block pasted once (the
  card's Copy button), so new threads carry the title line.

## Sign-off points

- **Merge, not rename.** "Show under" joins two groups. Recommended: yes. Alternative: let a stated `Project:` line
  beat a repository name when it matches a project the office already knows; this is riskier because pasted text
  could then move threads between projects.
- **Stand-in title from role and feature.** Recommended: yes, with the quiet line kept. Alternative: keep "no title".
- **Connections version words.** Recommended: yes.
