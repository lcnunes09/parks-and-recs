# Proposal: Remove inline role picker from thread cards

## Why

Thread cards in the **Threads** panel currently show an inline **Choose a role** row of pill buttons when a
thread did not report a role. Clicking one of those buttons only relabels the card in the office — it does
not change the running AI session or its instructions. That gives the wrong impression. The right fix for a
thread without a role is always starting the session with the right role.

## What Changes

- **Remove the inline "Choose a role" button group from thread cards** in the Threads panel.
- **Keep the "Needs fixing: no role" warning** on unlabelled thread cards so misconfigured launches remain
  clearly visible.
- **Keep everything else intact:** the queued-work role dropdown on the Board / Teammates view stays
  untouched, and the office's ability to store role choices stays intact for that view.

## Out of scope

- Changing or removing the role dropdown on queued work rows in the Board / Teammates view.
- Removing the server or live-window handling for saved role choices (can be revisited separately if the
  queued-work dropdown is ever removed).
- Changing how threads detect missing roles or how the warning wording reads.

## Assumptions

- Removing the inline buttons from the Threads panel stops misleading one-click relabelling while still
  surfacing every unlabelled thread with its existing warning.

## Sign-off points

1. **This proposal** (owner approves scope before any code is written).

## Capabilities

### Modified Capabilities

- `office-view`: removes the inline role-picker button group from thread cards while keeping the missing-role
  warning visible.

## Impact

- Threads panel: removes the inline role-picker buttons and updates its unit/end-to-end tests.
- Queued-work view and server: unchanged.
