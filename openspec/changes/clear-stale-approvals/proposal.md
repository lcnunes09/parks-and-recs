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

- **An Archive page, a tab beside Board.** Work that no longer needs the owner moves there by itself; nothing is
  deleted and nothing needs a tap. The home list shows only work that is still alive. The left column keeps only one
  quiet link to the page.
- **Work goes to the Archive on its own** when its pull request is merged or closed, when its thread is resolved
  or has ended, or when an ask has had no news for 4 hours. A merged pull request counts as the owner's approval of
  its step.
- **Work comes back home by itself.** Threads can start again after their pull request is merged. The moment an
  archived thread sends news, or asks something new, it leaves the Archive and shows at home again as in progress
  or waiting.
- **The header count only includes truly open items.** Archived work is never counted. The panel, the header, the
  tab number, the lantern and the N key all read the same list, so they cannot disagree.
- **Nothing to clear by hand.** There are no Clear or Dismiss buttons: archiving is automatic, and the Archive
  keeps everything visible if the owner wants to look.

## Out of scope

- Deciding for the owner: the office never approves, answers or merges anything on its own.
- Changing what a live ask looks like or how Allow and Not now work.
- Reading pull request titles, comments or code (only state, as in `read-pr-state-for-phases`).
- Closing threads or pull requests on the owner's behalf.
- A manual "archive this now" tap (can be added later if wanted).

## Sign-off points for the owner

- 4 hours with no news as the moment a leftover ask moves to the Archive.
- The Archive stays visible with a count, and never hides work that is still in progress.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: what counts as waiting for the owner, the Archive page and its link in the column, and the header count.
- `agent-state`: a wait is no longer endless; a leftover ask moves to the Archive.

## Impact

- Builds on `read-pr-state-for-phases` (merged pull request approves its step). If that change is built first, only
  the archiving rules and the Archive page remain; if this one is built first, it includes the merge rule.
