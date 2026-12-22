# Design

This is the only technical part. Product language lives in the proposal and the spec.

## What the code does today

- `archiveReasonOf` (`packages/core/src/work/open-items.ts`) archives a row as "quiet" when `item.waiting` is true and
  `now - lastNewsAt >= ARCHIVE_AFTER_MS`. `ARCHIVE_AFTER_MS` is `WAIT_FOR_OWNER_MS` (4 h, `work-states.ts`) and is
  also what seat freeing derives from. A row with `idle` (shown "Quiet") is never archived by time, only by a
  pull request ending. Rows with no PR and no `waiting` flag therefore stay home for ever.
- `endOf` returns `undefined` unless **every** known pull request has a fact that is not `open`. A pull request with
  no fact is "unknown", so the row stays. This is correct and fail-closed, but it is also why a pull request missing
  from the facts blocks archiving for ever.
- Facts come from `GithubPullRequestSource.list(repo)` (`apps/server/src/github/github-pull-requests.ts`): one `GET
  /repos/{repo}/pulls?state=all&sort=updated&direction=desc&per_page=100`. Anything outside the newest 100 by update
  time has no fact.
- A thread closed in the Claude app sends no note, so `lastNewsAt` stops moving and nothing else marks the end. Memory
  of earlier work: "ended" was removed as an archive reason because nothing set it.

## The change

### 1. Two quiet periods

In `work-states.ts` ("Tune values here only"):

- `WAIT_FOR_OWNER_MS = 4 h` (unchanged): rows that `waiting` on a question, an approval or a prompt.
- new `STALE_ANSWER_MS = 45 min`: rows that are `answered` (reply for the owner) or `idle`/quiet and have **no
  pull request**.

`OpenCandidate` gets one flag, `needsOwner` (true for ask / approval / permission prompt), set by `candidatesOf` in
`thread-panel.ts` from the row phase (`needs` and the approval step; `answered` and `idle` are false). Then:

```
quiet period = needsOwner ? ARCHIVE_AFTER_MS : STALE_ANSWER_MS
archive "quiet" when no PR && lastNewsAt older than the period && (waiting || idle || answered)
```

A row with a pull request keeps using only the PR (`endOf`), plus the 4 h rule while it `waiting`. The reason text in
`archive-words.ts` becomes "No news for 45 minutes" from the period that fired (it currently divides
`ARCHIVE_AFTER_MS`); `ArchiveReason` stays `"quiet"`, the period is carried in the archived entry.

Seat freeing keeps deriving from `WAIT_FOR_OWNER_MS`; only the Archive gets the shorter period. A row archived at 45
minutes frees its seat (existing rule "archived never holds a seat").

### 2. Find a PR that left the newest-100 window

`PullRequestSource` gets `get(repo, number): Promise<PullRequestRecord | undefined>` (single
`GET /repos/{repo}/pulls/{number}`, same five kept fields, same token, same `REPO` check and refusal handling).

`PullRequestWatch` (`pull-request-watch.ts`): after `list(repo)`, it takes the pull requests named by the rows for
that repo (from the projection's notes, already available as `heard()` / the PR addresses on rows) that are **not** in
the listed records, and reads each with `get`. Rules:

- Cap `LOOKUP_CAP = 10` per pass, oldest unknown first, so a busy office never makes a burst; the rest wait for the
  next pass. A found fact is kept in memory (`byRepo` extras) as long as a row still names it. Merged and closed
  facts never change, so they are kept for good; an open one is re-read each pass until it ends.
- A 404 or 403 on one pull request does not fail the whole reading (unlike `list`): that PR simply has no fact, the
  row stays (fail closed) and shows no health status. A 401/403 on `list` still marks GitHub "not connected" as today.
- Only these five fields are kept; nothing from the title, text or comments (`recordOf` is reused).
- The row's "waiting for a Reviewer" phase reads from a PR record. A PR with no record keeps the row's old phase and
  no PR chip (existing "no health" path), instead of being counted as an open PR.

### 3. Own news time (check, not new rule)

`candidatesOf` already uses a feature's own last note (finished-answer-lingers fix). The task below adds a test
across row kinds (line row, step row, idle row, agent row) so no row takes another thread's time. If a path is found
that still does, fix it in the same change.

### 4. End signal (investigate, small)

Task 1.1 checks, on a real cloud thread and on the owner's computer, which notes arrive when a thread is closed (a
final `session_end`-style note from the reporter's hook, a `Stop` hook). If a reliable end note exists it is
treated like the existing `done` state (ended at its time). If none exists nothing is added and the report says so;
the 45 minutes stand alone. No hook is added that sends more than the allow-listed metadata.

## What task 1.1 found (end note)

- The reporter already sends a `SessionEnd` hook as `session_finished` (state "done"), in the foreground on cloud
  threads. Earlier work on cloud status found that a cloud session can be paused or stopped at once when a turn
  ends, so `SessionEnd` may never fire there; only `Stop` (end of each turn) is reliable. Closing a thread in the
  app only hides it from the app: nothing in the hook payloads says so.
- Checking a real app close needs the owner's computer, which this build did not have. With no reliable end note
  found, none is built (task 4.1): the 45 minutes stand alone. If a later check on the owner's computer shows a
  reliable one, it becomes its own small change.

## Why this shape (SOLID, plain)

- One place holds each period, and the Archive rule reads them from there (no duplicated magic numbers).
- `PullRequestSource.get` is a small, separate method: the watch asks "what do I still not know?" and the source
  answers; the Archive rules stay pure and unchanged apart from the new period.
- Fail closed: unknown pull request means no claim, never a guess in either direction.

## Risks

- 45 minutes can archive a thread the owner stepped away from while it holds only an answer. It comes straight back
  when the thread speaks, and the answer card in Needs you is separate from the row. Sign-off point 1 covers it.
- Look-ups cost GitHub requests: at most 10 per pass, none when the token is missing, none for PRs already known.
