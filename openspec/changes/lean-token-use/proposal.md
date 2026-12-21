# Proposal: Lean token use in every project

## Why

Every Claude session on this computer spends plan tokens, and most of that spend is the same conversation being
re-read on each turn. Claude Code's own cost guide lists habits that keep conversations small and send routine work
to lighter models, but nothing makes sessions follow them. Reminding each project separately does not scale: new
projects and new threads appear all the time.

A code-map tool for coding agents is said to cut token use substantially. Checked against its maker's own
announcement: the figures are best-case maximums from internal tests on repositories it does not name, its hands-on
guide reports no measured result, and the tool needs a database (a local container or a paid cloud instance). It
only helps the part of the bill spent finding code, not the re-reading of long conversations. It is a pilot to
measure later, not a first step.

## What Changes

- The standing rules the setup already offers to add to the owner's personal instructions gain five short lean
  habits (listed below). The exact words are in the spec.
- An owner who already added the rules gets the new habits through the existing in-place refresh that an update
  already does (the rule from `standing-review-qa-rule`). It keeps her own lines, keeps a backup, never adds a block
  where there is none and leaves a damaged block alone. The update says in one line which habits were added.
  Whether to ask first is not decided here; the owner has not asked for it.
- The text pasted into cloud projects carries the same habits, since cloud threads never read personal instructions.
- The checked-in CLAUDE.md says that all work here follows the habits, and a plain-language page explains each one
  and why it saves tokens, including what the habits do not promise.
- The guide's version goes up by one and its change list gets an entry, so projects that follow the guide hear that
  new habits exist.
- No saving is promised. The owner checks it with the office's own work-token numbers (see tasks).

## Capabilities

### New Capabilities
- `lean-token-use`: the lean habits that sessions are told to follow, how they reach every project, and how they are
  explained.

### Modified Capabilities
- `standing-review-qa-rule`: its requirement "An update refreshes a rules block that is already there" is
  restated so that the refresh also covers the five habits and reports them in one line. Refresh in place, backup,
  no block added where none exists and damaged blocks left alone stay exactly as they are.

## The habit set the owner approves by merging

1. Start each separate task in a new thread.
2. Use the lightest model the owner has approved for the job; the strongest model only for design, review and risky
   work, and ask the owner first when that model is not already approved.
3. Give wide searches, long test runs and long logs to a helper, so only a short summary comes back.
4. Search first, then read only the part of a file that is needed.
5. Use low effort for mechanical tasks and high effort for planning and hard problems.

Merging this change approves those five habits and nothing else. The exact wording is in the spec.

## Out of scope (recorded as later, not specified)

- Trimming noisy command output before Claude reads it. It needs care so that a failing test can never look like a
  passing one.
- A pilot of the code-map tool on one project, measured with the office's own numbers first. It adds a tool and a
  database, so it needs its own approval.
- A nudge in the office when a thread has grown long.
- Editing other projects' own instruction files. The office never changes other projects.

## What is not possible

- Cloud threads cannot read personal instructions; they get the habits only through the pasted text.
- The habits are instructions Claude follows, not locks. A session can still ignore them.

## Sign-off points

- This spec, and the exact words of the five habits.
- Keeping the existing in-place refresh for already-added rules, with no extra question (the owner has not asked
  for one). If she wants an ask-first step, that is a separate change.
- Any later item above, each as its own change.

## Impact

- Affected: the standing rules list and the guide version in the core package, the Connections card's text for cloud
  projects, the checked-in CLAUDE.md and docs.
- No new dependency, no new data leaves the computer, and the office's reporting is unchanged.
