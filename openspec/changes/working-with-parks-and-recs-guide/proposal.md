# Proposal: One guide for any project that works with Parks & Recs

## Why

Parks & Recs is public, and any project can use it: a code project, a writing project, a scheduled-task project.
Today the knowledge of how a project's agents should behave is spread over several pages (thread seating, the cloud
guide, the release setup, the standing rules) and some of it only lives in one owner's own project instructions.
A new project, or an existing one, has no single thing to read, no single thing to copy, and no way to hear that the
rules changed. Three gaps show it:

- The shared standing rules say nothing about releases. A project can finish good work and never ask for it to be
  shipped.
- Nothing asks a project to keep one command line tool whose help lists every command, so each project invents its
  own way to run things by hand, and new commands go undocumented.
- A project that already has its own instructions has no safe way to adopt the rules: copying over them could erase
  choices it made on purpose.

## What changes

- **One canonical guide**, written for any project and any owner, kept in this repository and shown from the
  README. It covers: how the office and its agents work; how a project's agent starts a thread; how pull requests are
  followed; how a release is asked for; the project's own command line tool; how a new agent joins the office; the
  process from spec to ship and its shorter alternatives; and everything else a new project needs (connecting,
  updating, privacy).
- **A copy-this block** at the top of the guide: a short set of instructions the owner approves once and pastes into
  a project. It is the same list the office already keeps for every computer, with three new lines (ask for a
  release, keep the command help complete, keep to the guide's version).
- **Adopting without overwriting.** A project that already has instructions compares them with the guide and
  reports the differences to its owner. Nothing is replaced until the owner decides. Differences the owner keeps on
  purpose are written down in the project, so they are not raised again.
- **A version and a change list.** The guide carries a version number and a short list of what changed in each
  version and what a project should do about it. A project's instructions record the version they follow. When a
  project's agent sees a newer version, it tells its owner what changed and proposes the update. It never applies it
  silently.
- **An easy handoff.** The owner can hand the guide to a project with one sentence ("follow the instructions in the
  Parks & Recs guide"). The guide also gives a ready-made skill file for projects that prefer a command in their
  own folder, and the pasted block for projects that cannot read the guide themselves, such as cloud projects.
- **A clearer README.** It says what Parks & Recs is, who it is for, and how to use it with your projects.

## Out of scope

- Changing how the office looks or adding screens. Showing "this project is behind on the guide" in the office is a
  possible later step (decision 3).
- Building each project's command line tool. The guide says what it must do; each project builds its own.
- Moving the office's own command line scripts to the same help standard. That is a separate change.
- Changing how releases are published or who may publish. Only the owner's press publishes, as today.
- Creating or approving agents. The hiring flow already specified stays as it is; the guide only explains it.

## Decisions for the owner

1. **How the handoff works.** Recommended: **one sentence that points to the guide**; the project's agent reads it,
   compares, reports differences and, once you approve, writes the block into the project. Alternatives: a skill
   file saved in each project folder (works offline and in cloud projects that commit it, but one more file per
   project to keep fresh); or pasting the block yourself (works everywhere, no fetching, but you do the pasting and
   it goes stale first). Cloud projects do not read the personal instructions file on your computer, and may not be
   allowed to open web addresses, so for them the block is committed into the project once, through a pull request you
   approve.
2. **How a project hears about a change.** Recommended: **the project's agent checks the guide's version at the
   start of each thread** (when it can read it) and tells you if it is newer; your computers also refresh the shared
   rules block on update, as they do today. Alternative: only on a release note you pass along by hand (nothing to
   build, but easy to forget).
3. **Should the office also show which projects are behind?** Recommended: **not in this change.** It needs the
   reporter to send one more number and a card in the Connections area, so it needs the UX designer's drawing first.
   Say yes and it becomes the next change.
4. **The new shared rules.** Three lines join the list that every connected computer's block shows: ask for a
   release when one is needed, keep the command help complete, keep to the guide's version. Recommended: **yes**.
   The alternative is to keep them only in the guide, so projects that never paste the block never see them.
5. **Which process is the default.** Recommended: spec, build, review, QA, ship for any project with a build step;
   build, review, ship for small fixes; spec only for ideas; none of them for writing or scheduled-task projects.
   Each project may name its own default in its instructions.

## Sign-off points

1. This proposal (merging this pull request).
2. The wording of the copy-this block and the three new shared rules (shown in the design).
3. The README wording for a public audience.
4. Decision 3, if you want the office to show projects that are behind (then a UX designer draws it first).

## Capabilities

### New Capabilities

- `project-guide`: the canonical guide, the copy-this block, adopting without overwriting, the version and change
  list, and the README.

### Modified Capabilities

- `activity-reporter`: the shared standing rules gain release, command help and guide-version lines.

## Impact

- A new guide page and a skill template in the docs; the README is rewritten for a public reader.
- The shared rules list grows by three lines; computers pick them up on the next update, as they do today.
- The existing cloud guide keeps its role (environment setup) and points to the new guide for everything else, so
  nothing is said twice.
- No new server behaviour and no new data leaves any computer.
