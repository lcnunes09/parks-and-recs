# Proposal: Stop showing approvals that are no longer needed

## Why

The Threads panel and the header count ("N need you") sometimes list work as waiting for the owner when nothing is
waiting. Seen on 2026-12-19: six items across two projects, among them steps whose pull requests are long finished,
all offering an approval the owner had nothing to do about. A count you cannot trust is worse than no count: the
owner checks, finds nothing, and stops believing the office, which is the same harm the cloud-status work fixed for
"working".

We looked at why (details in design.md). There are three causes, and they stack:

1. **A step with a pull request can never be approved from inside the office.** The office only treats a step as
   approved when the owner taps Approve, and a step with a pull request has no Approve button. The planned fix
   (`read-pr-state-for-phases`, a merged pull request approves its step) is written but not built yet. So every
   finished step with a pull request waits for the owner forever, even after she merged it.
2. **An ask never expires.** A question or a permission request stays "waiting for you" however long it has been,
   by design. When the answer is given somewhere the office cannot see (another computer, the Claude app), or the
   thread ends without sending its last note, nothing ever clears it.
3. **The count adds up everything that waits, with no check on whether it is still true.** Old asks, finished
   steps and role-less threads all count the same as a live question.

## What Changes

- **Each kind of ask has a clear moment when it stops needing the owner**: its pull request is merged or closed,
  its thread is resolved or has ended, a newer note from the same thread shows it moved on, or the owner clears
  it. A merged pull request approves its step (this reuses the rule from `read-pr-state-for-phases`; nothing is
  built twice).
- **An ask that nobody has touched for a long time is shown as old, not as waiting.** After 4 hours with no
  news from its thread, an ask leaves the count and the alerts (lantern, tab number, the N key) and moves to an
  "Old" group in the panel, labelled with how long it has been. It is never deleted silently: it stays visible
  until the owner clears it or the thread speaks again.
- **One tap clears the leftovers.** "Clear old" in the panel header dismisses every old item at once, and each old
  row has its own Dismiss. Clearing hides the item; if the same thread sends a new ask, that new ask shows
  normally. Clearing is remembered across restarts and across her computers.
- **The header count only includes truly open items.** An item counts only while its pull request is still open
  (or it has none) and its thread is live and not old. The panel, the header, the tab number, the lantern and the
  N key all read the same list, so they cannot disagree.

## Out of scope

- Deciding for the owner: the office never approves, answers or merges anything on its own.
- Changing what a live ask looks like or how Allow and Not now work.
- Reading pull request titles, comments or code (only state, as in `read-pr-state-for-phases`).
- Closing threads or pull requests on the owner's behalf.

## Sign-off points for the owner

- 4 hours as the moment an unanswered ask becomes "Old" (shorter hides real asks sooner; longer keeps stale ones
  in the count longer).
- Old asks leave the count and alerts but stay listed until cleared.
- "Clear old" is shared across her computers, like the other office settings.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: what counts as waiting for the owner, the Old group, clearing, and the header count.
- `agent-state`: a wait is no longer endless; an ask can age into "old".

## Impact

- Builds on `read-pr-state-for-phases` (merged pull request approves its step). If that change is built first, only
  the expiry, the Old group and Clear old remain; if this one is built first, it includes the merge rule.
