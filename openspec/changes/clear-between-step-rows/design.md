# Design: Rows between steps clear up when their thread has ended

## Context

Facts from reading the code on main (Dec 23). All in `apps/web/src/office-model/thread-panel.ts`
(`candidatesOf`) and `packages/core/src/work/open-items.ts` (`archiveReasonOf`).

- A row between steps has state `line`. In `candidatesOf`, `inLine` is true for it.
- With a pull request: the candidate is given `waiting: true` and **no** `lastNewsAt`. `archiveReasonOf` then
  never reaches the quiet rule, so only `endOf` (a merged or closed fact) settles it. An unreadable PR has no fact.
- Without a pull request: `lastNewsAt = max(base.lastNewsAt, f.live === undefined ? heard(holder) : 0)`.
  A row between steps has no live notes, so the holder (a shared teammate row) is always used.
- The 45 minute rule (`needsOwner: false`, from `calm`) covers only `quiet` or "Has an answer" rows, not `line`.
- Facts about unread pull requests already reach the model as `pullRequestUnread` (`UnreadLookup`, reasons
  `repo-refused`, `checks-refused`, `read-failed`, `not-yet`), built in say-when-pr-checks-unread.

## Decisions

1. **Own news only for `line` rows.** Drop the `heard(holder)` term when `inLine`. The row's own time is
   `feature.lastSeenAt` already carried by `featureCandidate` (`base.lastNewsAt`). Falling back to `heard(holder)`
   remains for non-line rows with no live notes (unchanged, PR 396).
   - If `base.lastNewsAt` is undefined, use the time the office first saw the row. The panel already tracks
     `since` per line row; if the feature has none, build it from the earliest step note. Task 1.1 result: a row between steps always carries `feature.lastSeenAt`, so no fallback is needed.
2. **Unreadable PR gets the quiet limit.** For `inLine` with a pull request, keep dropping `lastNewsAt` unless
   every PR of the row (`pullRequests ?? [pullRequest]`) is open and has `pullRequestUnread` in
   `{repo-refused, checks-refused, read-failed}`. In that case pass `lastNewsAt` (own news) and `waiting: true`.
   `archiveReasonOf` needs no change: `!hasPullRequest` is false, so the period is `ARCHIVE_AFTER_MS` (4 h).
   - `not-yet` is excluded on purpose: it exists for one reading and would otherwise let a row go on a first-load
     race. A PR with a fact (merged/closed) is settled by `endOf` first, as now.
   - The rule is computed in the web model because the unread lookup lives there; the core function stays pure and
     keeps its single quiet rule. This keeps `open-items.ts` unaware of GitHub read problems (single
     responsibility), and one rule serves both the panel and Board.
3. **Reason line.** `archive-words.ts` already words `quiet` as "No news for N hours" from `after`; no change.
4. **Return.** Archiving is computed every pass from facts, so a new Reviewer thread (its own row or news) stops
   matching and the row is home. Nothing stored. Test it anyway.
5. **No new end signal.** Task 1.1 of clear-stale-rows found none reliable; this change does not look again.

## Trade-offs

- A real queue that waits more than 4 hours with an unreadable PR is archived early and returns on the next news.
  Cheap, because archiving stores nothing.
- Alternative of a shorter limit (45 minutes) was rejected as a default: a line row can wait for a free desk
  legitimately (seat rules), so a short limit would hide real queues.
- Alternative of treating "not read yet" as unreadable was rejected: it flaps.

## Tests (red first)

- `archiveReasonOf` unchanged; add tests through `candidatesOf` / the panel model.
- Replay of the traced case: row between steps, other Sam thread active, own last news 5 h ago, no PR: archived.
- Unreadable PR (each of the three reasons) with 4 h quiet: archived "No news for 4 hours"; at 3 h 59 m: stays.
- `not-yet` and read open PR with 8 h quiet: stays.
- Unreadable then merged: "Pull request merged".
- Archived, then a Reviewer row starts or own news: home.
