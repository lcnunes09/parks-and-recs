# Design

This is the only technical part. Product language lives in the proposal and the spec.

## Where the 30 minutes live today

- `seatEnd(session)` in `packages/core/src/state/derive-agent-states.ts` decides when a session stops holding a
  seat: `done` at its last note, everything else at `lastEventAt + SEAT_QUIET_MS` (30 min, the Cloud crew's
  `CLOUD_QUIET_MS`), and "blocked" forever on the owner's computer (a blocked cloud thread also times out).
- `seatThreads()` (`thread-seating.ts`) is pure: it takes `SeatingInput { start, end, skill, ... }` and returns seats.
  A thread waiting for a seat becomes `ready` at the first `end` of a holder it can take.
- So a cloud thread that reported (`reply_ready` -> state `replied`) holds its seat for 30 quiet minutes. That is the
  line the owner sees.

## The change

`seatEnd` gets a rule for cloud sessions only (`runsIn === "cloud"`):

| Session at its last note | End of seat |
| --- | --- |
| `done` (session finished) | `lastEventAt` (unchanged) |
| `replied`, not a question (the `ASKED_LINE` turn-end rule from `show-questions-in-needs-you` stays the test), no running helper | `lastEventAt + REPLY_GRACE_MS` (2 min) |
| the thread is resolved, or its pull request is merged/closed with no news after it (the facts `archiveReasonOf` already reads) | the moment of that fact |
| `blocked`, `thinking`, `calling_tool`, `handoff` | unchanged (30 min fallback; cloud blocked unchanged) |
| anything else, no ending ever seen | `lastEventAt + 30 min` (unchanged fallback) |

`REPLY_GRACE_MS` lives next to the other quiet periods in `work-states.ts` ("Tune values here only"), as does the
30-minute fallback, so one file holds every time.

"No helper still working": `SessionState.helpers` already records open `subagent_started`/`subagent_finished`
pairs; an unfinished helper keeps `handoff` as the session's state and holds the seat.

"Resolved / merged": the engine does not read GitHub. The ended flag and PR facts are already computed in the work
layer (`open-items.ts`: `ended`, `pullRequest`, `PullRequestFacts`). They are passed to the seating as an optional
`endedAt` per thread. When absent, the seating works exactly as today (fails closed to the 30 min fallback).

## Threads left waiting on the owner, and archived rows

The QA replay found two more ways a seat is held for nobody:

1. **Own computer, waiting for the owner:** `seatEnd` returns `Number.POSITIVE_INFINITY` for a blocked session that
   does not run in the cloud. Replace it with `lastEventAt + WAIT_FOR_OWNER_MS` (4 h, next to the other periods in
   `work-states.ts`, equal to `ARCHIVE_AFTER_MS` so both clocks agree; derive one from the other, not two numbers).
   Any new note restarts it. Cloud blocked stays `lastEventAt + 30 min`. The `SeatingInput.end` comment ("`Infinity`
   while it waits for the owner") and the temporary-teammates note that an extra stays "however long" are updated.
2. **Archived rows hold seats.** Seating never reads the Archive today, so rows archived as "no news" still count as
   holders. Pass the archive facts the work layer already computes (`archiveReasonOf`: merged, closed, ended, quiet)
   into seating as `archivedAt?: number`; `end = min(end, archivedAt)`. The Archive stays the source of truth and
   seating only reads it; the Archive does not read seats (no loop). A row that comes home has no `archivedAt`, so
   its seat comes from its own latest note as for any thread.

Because the work layer decides "archived" from lines that include the thread's latest news, a thread that speaks
again is both un-archived and seated in the same pass; no flicker. Tests replay the five-prompt case from the QA
report: five Builder threads on permission prompts, archived as quiet, then a sixth Builder thread starts.

## Purity and late notes

Seating stays a pure function of the notes, so every computer shows the same picture. Notes carry the time they
were made, not the time they arrived, so a late end note frees the seat from its own time. The risk: replaying with
the late note could seat a waiting thread *earlier* than a thread that started in between, which would push that
thread out of a seat it was already shown in. Rule:

- A release time is clamped to the latest start of any thread that began after it and already holds a seat in the
  current picture (`end = max(end, latestSeatedStartAfter)`). A late note therefore frees seats only from the
  moment nobody already sitting would be moved.
- Test first: build the picture, then add the late note, and assert no seated thread changes seat.
- Open question for build: if the clamp changes more than a handful of lines in `seatThreads`, take it as a post
  step over the finished seats instead of inside the loop. Either way the function stays pure.

A late "replied" note older than the thread's latest news does not end anything: the end applies only when it is
the latest note of the session (the engine already applies `isOvertakenByEnd` for same-moment middle notes; this
extends the same idea to seat ends).

## Returning threads

A thread that sends news after its seat ended is a new `SeatingInput` period for the same session (the pure seating
already takes the `start` of the latest phase as `ready`). Its `waitedSince` is the time of the news, so it goes to
the back of the line and "Waiting N min" counts from then. `extraLook(sessionId)` keeps the same extra for the same
thread (existing behaviour), and the previous teammate is preferred when free because `candidates` are tried in
roster order and the main teammate is first; add a test so the preference is explicit, not accidental.

## The line, the badge, the extras count

No new data. `waitingFrom` and the held-extras count are derived from the same seats, so once `seatEnd` is earlier
they follow. Tests assert: waiting count drops, `max_extras` is never exceeded when several seats free and fill in
one tick, and an extra whose thread finished stays on for a next thread of the same role (existing rule) or leaves.
One tick (the 15 s ticker) can free several seats: they are filled in one pass, in line order, so no row is
shown in the line, removed and shown again.

## Archive interaction

`archiveReasonOf` is not touched. The Archive needs the row to be `waiting` (owner asks) except for PR-ended and
quiet rules as they are today; a finished row with no seat stays in the home list until those rules archive it.
Seat holding never reads the Archive, and the Archive never reads seats, so there is no loop.

## Trade-offs

| Choice | Why | Cost |
| --- | --- | --- |
| 2 min grace only for plain reports | Covers quick follow-ups and late/out-of-order end notes | A waiting row waits up to 2 more minutes |
| No grace for ended/resolved/merged | Those are final, nobody continues | Relies on the work layer's facts being correct (fails closed) |
| 2-minute rule for cloud only | Terminal threads can be continued silently by the owner at the keyboard | Local plain reports still hold 30 minutes (a later change) |
| 4 h for unanswered prompts, tied to the Archive | One clock for a row and its seat | A thread answered later queues if the role is full |
| Keep the 30 min fallback | Not every cloud thread sends an ending (lost hook, older reporter) | Those threads still hold seats up to 30 min |

## SOLID

The timing rule lives in one place (single responsibility: `seatEnd` decides the end, `seatThreads` only seats).
The seating function takes the end times as input and does not know why they are what they are (open/closed). New
ending kinds are added to the table without changing the seating.

## Security

No new input: only note kinds the office already receives (turn end, session end, helper start/finish) and PR facts
it already reads. Nothing new leaves the computer, nothing is stored. If any fact is missing or unclear the seat is
kept for the 30-minute fallback (fails closed).

## What was found and built

Checked against the code (task 1.1; no live cloud notes were available to the builder, so the replay in the tests
uses the same note kinds the reporter already sends):

- A turn end arrives as `reply_ready` (state `replied`); a turn that used an asking tool becomes `blocked` with the
  question line. A session end is `session_finished` (`done`). Both carry the time the note was made, not arrived.
- The engine drops a note older than the session's latest one, so an old "reported back" note after newer news
  changes nothing, and a late end note is placed at its own time. Because seating is a pure replay of the notes,
  no clamp inside `seatThreads` was needed: tests pin that a late end frees the seat and moves nobody who sits.
- A session was one record with one `sessionSince`, so a thread that spoke again looked as if it never left its
  seat. The engine now keeps `seatSince`: the first note after the seat had been let go starts a new stay, and the
  seating and the line count from there.
- `seatEnd` moved to `seat-end.ts` so the engine and seating share it. Rows keep their own rule (`shownUntil`), so
  a thread that lets go of its seat keeps its row and words; only the desk and the line follow the new rule.
- The work layer passes `closedAt` (pull request merged or closed, no news after the grace) through
  `withSeatClosures`. This covers merged, closed, and so the archived-for-those-reasons case. Quiet archiving needs no
  fact: the 4 hours are the same number (`WAIT_FOR_OWNER_MS`, from which `ARCHIVE_AFTER_MS` is derived).
- A "resolved" thread: the office has no separate resolved signal. A resolved thread ends its session, which
  is the `done` case.
