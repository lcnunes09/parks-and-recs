# Proposal: A cloud thread lets go of its seat when it has finished

## Why

A cloud thread that has answered and has nothing left to do keeps its teammate's seat for 30 minutes of quiet. With
five Builder seats and four or more finished threads, new threads show as waiting in line ("Waiting 28 min for a
Builder · first in line") although nothing is really queued: the seats are held by threads that already finished.
The owner sees a line that is not real, and the real rows look stuck behind people who left their desks.

The 30 minutes exist because the office cannot always tell that a thread is done. But in most cases it can: the
thread said so. A plain report, a resolved thread and a merged pull request are all clear endings. This change lets
the seat go at those moments, and keeps the 30 minutes only for threads that never say.

## What changes

- **A finished thread frees its seat.** A cloud thread has finished when it has reported back with no question for
  the owner, nothing it still waits for, and no helper still working for it. Its teammate (or extra) is free for the
  next thread in line.
- **Three kinds of ending.**
  - **The thread is over** (it ended, was resolved, or its pull request merged): the seat frees at once.
  - **A plain report** (the thread answered and went quiet): the seat frees after a short grace period of **2
    minutes**, not 30.
  - **No ending at all** (the thread never reported one): the 30 quiet minutes stay, as today.
- **Who keeps a seat.** A thread that asked the owner a question, is blocked waiting for an approval, is still
  working, or has a helper still working keeps its seat. Waiting for the owner never frees a seat by itself.
- **A thread that speaks again sits down again.** It takes a free teammate with its role (its old one if free), or a
  free extra seat; only when none is free does it join the line, at the back, with the time it started waiting again.
- **Rows leave the line, nobody flickers.** When a seat frees, the first thread in line takes it, the next one moves
  up ("2nd in line" becomes "first in line"), and a waiting count that was shown goes down or clears. Nobody who
  already has a seat is moved because of a late note, and a finished row stays in the Threads panel where it was.
- **Extras too.** A freed extra seat counts against the extras limit again at once, so the line for any role can
  use it. If the next thread in line has the same role, the extra stays on for it, as before.
- **The Archive is unchanged.** Freeing a seat does not archive a row, and archiving does not decide a seat. A
  finished row waits at home as before until its pull request ends it, its thread is resolved, or it has been quiet
  for 4 hours.

## Why 2 minutes

A turn can end and the very next turn start moments later (a quick follow-up from the phone, a reviewer answering,
a long run that restarts). Notes from the end of a turn can also reach the office in either order or a little late.
With no wait, a thread that ends and immediately continues would lose its seat to the next in line and then queue
behind it, the exact flicker this change must avoid. Two minutes covers a quick follow-up and a late note, and is
short enough that a row waiting in line hardly notices. A thread that is truly over (ended, resolved, merged) has
no such risk, so it frees its seat at once.

## Out of scope

- Threads on the owner's own computer. They keep today's rule. The same idea could be applied later.
- Questions and approvals timing out. A cloud thread that asked a question keeps whatever it has today.
- New screens or new wording. The line rows, the "N waiting" badge and the Archive already exist; only what they
  show changes. If the owner wants a drawing, the UX designer is asked first.
- How rows in the line are named (fixed in an earlier change).
- Starting, stopping or reordering threads, and any change to the extras limit.

## Sign-off points

1. **2 minutes of grace after a plain report** (at once for ended, resolved and merged). Recommended. Alternatives:
   none (flicker risk) or 5 minutes (longer line for no clear gain).
2. **A pull request waiting for the owner's sign-off does not hold a seat.** The thread has finished its turn; the
   owner's answer is a new message that wakes it up. Recommended. The alternative keeps the seat until the owner
   decides, which brings the stuck-line problem back.
3. **A returning thread joins the back of the line** when no seat is free. Recommended, so nobody who has waited
   longer is overtaken.
4. **Cloud threads only for now.** Recommended; local threads keep 30 minutes.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: when a thread lets go of its seat, who keeps one, and what the line does.
- `cloud-crew`: a finished cloud thread frees its teammate.
- `office-view`: rows leave the line and the waiting count follows.

## Impact

- The seat-holding time of a cloud thread, the "turn ended with nothing open" rule, and the line.
- No new data leaves any computer. Only the kinds of notes the office already receives are used.
