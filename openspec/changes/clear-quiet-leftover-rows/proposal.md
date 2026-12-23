# Proposal: Quiet leftover rows leave, and a work row shows its real title

## Why

Looking at an office with two rows for one working thread found two separate gaps in the Threads panel.

1. **A row whose thread has ended stays "Quiet" for ever.** A work row (one piece of work with its steps, for example
   a QA check) can outlive its thread: the cloud thread was silent for 30 minutes, so it sent no more notes. The row
   then says only "Quiet". It should leave after the quiet time, but it never does, because the office counts the
   teammate's news instead of the thread's. A teammate (for example Kenji) is one character shared by many threads,
   so any other thread of Kenji, in any project, keeps restarting the clock. Earlier fixes covered rows with notes of
   their own and rows between steps, but not this row: it is not in line and has no notes.
2. **A work row shows a made-up name instead of its thread's title.** The row's name is its feature label turned
   into words ("Bats shellcheck"), while the thread has a proper title in the app ("Quick fix: Shellcheck errors in
   CLI tests"). The owner cannot match the row to the thread she opened.

## What changes

- **A row whose thread has no notes of its own counts quiet time from its own last news only.** Another thread of
  the same teammate never keeps it at home. It leaves after the usual quiet time (45 minutes for a quiet row with no
  pull request) and comes back when its own thread speaks again or a new step starts.
- **A work row shows the title of its current thread when the office knows it.** The role tag at the start of the
  title is left off, as everywhere else. When no title is known, the row shows the readable feature label, as today.
  The Archive, Chat and "Show me" use the same text.
- **Nothing else changes**: no new end signal, no new message to GitHub, and rows that have notes of their own, rows
  between steps and rows with an open readable pull request behave as before.

## Out of scope

- Reading titles that the office does not receive today (covered by the separate change that reads a cloud thread's
  title from the app).
- Changing 45 minutes, 4 hours, or the Archive's wording.
- Any "close this row" button.

## Sign-off points

1. **Own news only for every row without notes of its own.** Recommended: it is one simple rule ("a row never
   borrows its teammate's news"), and archiving costs nothing because the row returns on its own news. Alternative:
   keep borrowing while the teammate is visibly working at a desk, which keeps the bug for a teammate with several
   threads.
2. **Quiet time for such a row.** Recommended: the same 45 minutes as other quiet rows with no pull request.
   Alternative: 4 hours (the length for rows waiting on you).
3. **Which thread's title a work row shows.** Recommended: the thread of its current step, because that is the one
   "Show me" opens. Alternative: the thread that started the work, which keeps one name for the whole chain but may
   open a different thread than it names.
4. **Between steps (nobody holds the work).** Recommended: show the title of the last step's thread until the next
   thread starts. Alternative: the readable feature label while in between.
5. **No known title.** Recommended: the readable feature label (today's behaviour), not the "Needs fixing: no title"
   warning, because the label is real work the owner named. Alternative: the warning, which would mark every older
   work row yellow.
6. **A drawing check.** Recommended: a small check by the UX designer that the longer titles fit on one line and
   in the phone view, since visible text changes. Alternative: skip it.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: when a work row with no notes of its own leaves, and what name a work row shows.

## Impact

- Stale "Quiet" rows from ended cloud threads disappear after the quiet time, whatever other threads their teammate
  runs.
- Work rows read like the threads in the app.
- No new requests and no new data sent anywhere.
