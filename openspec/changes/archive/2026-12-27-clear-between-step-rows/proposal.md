# Proposal: Rows between steps clear up when their thread has ended

## Why

A row between two steps (for example "Build done, waiting for a Reviewer") can stay in the Threads panel for ever,
even after the owner closed the thread in the Claude app. Checking one such row found three reasons:

1. **The shorter quiet time does not reach rows between steps.** The recent clean-up of answered and quiet rows
   skips them, because nobody holds them at that moment.
2. **A row between steps that has a pull request ignores quiet time on purpose.** Only that pull request merging or
   closing settles it. If the office cannot read the pull request, nothing ever settles the row.
3. **A row between steps with no pull request borrows its teammate's news.** A teammate (for example Sam) is one
   character shared by many threads, so any other thread of Sam talking restarts this row's 4 hours. An earlier fix
   stopped this for rows that have their own notes; rows between steps have none, so they were missed.

The office cannot learn that a thread was closed in the app: no end signal exists, and none is invented here. So
the fix is to let such a row age out honestly from its own last news.

## What changes

- **A row between steps counts quiet time from its own last news only.** Another thread of the same teammate never
  keeps it at home.
- **A row between steps whose pull request cannot be read leaves after 4 hours of quiet.** "Cannot be read" means
  the office says "Checks not read" because the token cannot see the repository or the read keeps failing. A row
  whose pull request is simply not read yet, or is read fine, keeps today's rule (only the pull request settles it).
- **A row comes back when a real Reviewer starts.** If a thread of the next step starts or speaks, the row is home
  again, as for any archived row.
- **The Archive says why.** The reason line for these rows reads "No news for 4 hours", like other quiet rows.

## Out of scope

- Any new end signal or "session ended" note (decided earlier; none is reliable).
- Changing 4 hours for rows that wait on the owner, or 45 minutes for answered and quiet rows.
- Archiving a row between steps whose pull request is open and readable: the pull request still decides.
- A "Close this row" button.

## Sign-off points

1. **4 hours for a row between steps** (own news only). Recommended: the same length the owner already chose for
   waiting rows. Alternative: 45 minutes, which would also clear a queue that is merely waiting for a free desk.
2. **Unreadable pull request gets the same 4 hours.** Recommended: it is the only way a closed thread with an
   unreadable pull request can ever leave. Alternative: leave such rows open and rely on "Checks not read" so the
   owner can see and fix the token.
3. **Which unreadable reasons count.** Recommended: "cannot see this repository", "cannot read checks" and
   "reading failed". "Not read yet" never counts, because it clears itself on the next reading.
4. **A readable open pull request is never archived by time.** Recommended (unchanged); a long review is not a
   closed thread.
5. **Coming back is automatic.** Recommended: a new Reviewer thread, or any news from the row's own thread, brings
   it home, so archiving early costs nothing.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: when rows between steps go to the Archive and how their quiet time is counted.

## Impact

- Rows left behind by closed threads disappear by themselves after 4 hours instead of never.
- A thread that is only waiting in a real queue for a Reviewer is archived after 4 hours with no news, and returns
  when the Reviewer starts.
- No new requests to GitHub and no new data sent anywhere.
