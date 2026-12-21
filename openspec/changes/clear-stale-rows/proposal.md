# Proposal: Stale rows in the Threads panel clear up sooner

## Why

The Threads panel still shows rows for work that is finished. Three kinds were seen on the same day:

- A QA tester row for a check that was done and closed still says "Has an answer for you".
- A Release keeper row for a release that was prepared and closed still says "Quiet".
- A row in another project shows a pull request as "Waiting for a Reviewer", although that pull request was merged
  days ago.

A panel that lists finished work makes the real work harder to find, and the owner has to wonder whether each row
is true. Two causes are known:

1. **A thread closed in the Claude app tells the office nothing.** A row with no pull request therefore waits out
   the whole 4 hours of quiet before the Archive takes it. 4 hours was kept earlier because a row that waits for the
   owner may be answered much later. A row that only has an answer or is quiet is a different case: nobody is waiting
   on the owner.
2. **The office reads only the newest 100 pull requests of each repository.** A pull request that fell out of that
   window is neither seen as merged nor seen as closed, so the office treats it as open for ever and its row never
   leaves.

## What changes

- **Answered and quiet rows with no pull request leave sooner.** After **45 minutes** with no news they go to the
  Archive (instead of 4 hours). Recommended range was 30 to 60 minutes; see sign-off point 1.
- **Rows that wait on the owner keep 4 hours.** A question, an approval, or a permission prompt is never archived
  after 45 minutes.
- **An old pull request is still looked up.** When a pull request a row points to is not among the newest ones, the
  office asks GitHub about that one directly. If it is merged or closed, the row is treated as ended, like any other
  ended pull request. If the answer cannot be read (no access, GitHub down), nothing is claimed and the row stays,
  as today.
- **The office says so when it cannot tell.** If a row's pull request cannot be read at all, the row keeps its
  status but is not described as "waiting for a Reviewer" on that basis alone; it shows the pull request without a
  health status, as for any pull request the office could not read.
- **A real end signal, where one exists.** The office already treats "thread resolved" and "session finished" as
  ends. This change also uses any further end note the Claude app or the reporter sends when a thread stops, if
  checking shows one exists. If none exists, nothing is invented and the 45 minutes cover it.
- **A row keeps the time of its own last news.** A thread's quiet time is counted from its own last note, never from
  another thread of the same teammate. (An earlier fix did this for features; this change adds a check for every
  kind of row.)

## Out of scope

- A "Close this row" button or manual clean-up (the owner can already archive a row by hand if one exists).
- Changing how the Archive looks or what it says, other than the reason line for the shorter quiet time.
- Reading more than the newest pull requests in bulk; only the specific pull requests rows need are looked up.
- Any change to how seats are freed (a separate change already covers that).

## Sign-off points

1. **45 minutes for answered and quiet rows without a pull request.** Recommended: long enough that a coffee break
   does not lose a row, short enough that a closed thread is gone before the next one starts. Alternatives: 30
   minutes (cleaner, a short break can archive a live thread) or 60 minutes.
2. **4 hours stays for rows that wait on the owner.** Recommended; the owner chose it earlier.
3. **Rows that have a pull request still follow it.** A row with an open pull request is not archived by quiet time
   alone, as today.
4. **A row that speaks again comes home from the Archive** (unchanged), so an early archive costs nothing.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: when answered, quiet and waiting rows go to the Archive, and how an old pull request is judged.

## Impact

- Rows with no pull request clear faster; rows tied to an old pull request clear once GitHub says it ended.
- A few extra read-only GitHub requests, only for pull requests that are named by a row and missing from the newest
  100 (capped per reading).
