# Proposal: Lean token use in every project

## Why

Every Claude session on this computer spends plan tokens, and most of that spend is the same conversation being
re-read on each turn. Claude Code's own cost guide lists habits that keep conversations small and send routine work
to lighter models, but nothing makes sessions follow them. Reminding each project separately does not scale: new
projects and new threads appear all the time.

A claim is going around that a code-map tool for coding agents cuts token use by half. Checked against Google's own
announcement: the figures are "up to" maximums from internal tests on repositories it does not name, its hands-on
guide reports no measured result, and the tool needs a database (a local container or a paid cloud instance). It
only helps the part of the bill spent finding code, not the re-reading of long conversations. It is a pilot to
measure later, not a first step.

## What Changes

- The standing rules the setup already offers to add to the owner's personal instructions gain five short lean
  habits: a new thread per task, the lightest approved model that fits, helpers for noisy work, reading only the
  part of a file that is needed, and low effort for mechanical work. The exact words are in the spec.
- An owner who already added the rules is shown the new lines and asked before the update changes them.
- The text pasted into cloud projects carries the same habits, since cloud threads never read personal instructions.
- Parks & Recs' own project instructions say that all work here follows the habits, and a plain-language page
  explains each one and why it saves tokens, including what the habits do not promise.
- No saving is promised. The owner checks it with the office's own work-token numbers (see tasks).

## Capabilities

### New Capabilities
- `lean-token-use`: the lean habits that sessions are told to follow, how they reach every project, and how they are
  explained.

### Modified Capabilities

None.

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
- Asking again before an already-added block of rules is updated, because the owner approved the old words, not the
  new ones.
- Any later item above, each as its own change.

## Impact

- Affected: the setup command's standing rules, the Connections card's text for cloud projects, this project's own
  instructions and docs.
- No new dependency, no new data leaves the computer, and the office's reporting is unchanged.
