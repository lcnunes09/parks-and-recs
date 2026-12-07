# Proposal: The model badge follows the model that is answering

## Why

The office shows each agent's model as a small badge, and the model rule (Sonnet 5.5 unless you approve
otherwise) depends on that badge being true. Today the badge shows the model a session **started** on and keeps it
for the whole session. A long-running thread that was started on Opus and later switched to Sonnet 5.5 (for
example when the project's default model changed) still shows Opus, so the office can claim an agent works on a
bigger model when it no longer does. The opposite can also happen: a thread that switched up to a bigger model
mid-session keeps showing the smaller one, which hides exactly what the rule is meant to surface.

## What Changes

- **The badge shows the model that gave the latest answer.** When a session finishes a turn, the office learns
  which model wrote that answer and shows it. The model the session started on is still used until the first
  answer.
- **A helper's model never replaces its starter's.** A helper may run on another model; that stays on the
  helper's own badge and never changes what the main thread shows.
- **Nothing new is shared.** The office already reads the session's log to count work tokens; it now also notes
  the model name of the latest answer, which is a model id such as "claude-sonnet-5-5" and nothing else.

## Out of scope

- Changing which model a thread runs on. The office only shows it; the rule and its approvals are unchanged.
- Any new address, login or key.

## Sign-off

- You approve this proposal (merge the spec PR) before any code is written.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-events`: a note that ends a turn can carry the model of the latest answer, and the office shows it.

## Impact

Hook reporter (reads one more fact from the log it already reads), the note's shape (one optional model name),
and the state rules (the session's model follows it). No change to the model rule, approvals or alerts, and no
new dependency.
