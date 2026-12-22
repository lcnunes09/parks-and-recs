# Design

This is the only technical part. Product language lives in the proposal and the specs.

## What the code does today

- `pullRequestHealth` (`packages/core/src/work/pull-requests.ts`) returns no status when a record has no `health`,
  and `pullRequestLines` treats such a pull request as "open, no status": silent.
- No `health` is set when: the repository is refused (`RepoReading.state = "refused"`, `problem` set only if all are
  refused); checks are unreadable (`health.checks = "unreadable"`, never gives a chip; only the Control tower card
  says so via `checksUnreadable`); `healthOf` returned `undefined` (detail read failed, swallowed); the pull
  request came from `GithubPullRequestSource.get`, which returns a record without health; or the per-pass cap
  `HEALTH_CAP` (20) was spent.
- `get` is the look-up added by `clear-stale-rows` for pull requests outside the newest 100.
- The page learns the release from `snapshot.version` (`office-connection.ts`) and the header updates live, but the
  page's own code is whatever was loaded when the tab opened. There is no build id in the page.

## The change

### 1. A reason on every open record without a status

Add `PullRequestRecord.unread?: "repo-refused" | "checks-refused" | "read-failed" | "not-yet"`, set by the reader
and only when the record is open, not a draft, and has no usable status:

- list refused (`GithubRefusedError`) → every cached/known record of that repo: `repo-refused` (set by the watch from
  `RepoReading.state`, not by the source).
- `healthOf` gave `checks: "unreadable"` and merge is not `conflicts` → `checks-refused`. (Conflicts keep their chip.)
- `healthOf` returned `undefined` or threw → `read-failed`.
- cap or allowance spent, or a `get` look-up with no health yet → `not-yet`.

The values are a closed set of fixed strings, so nothing GitHub says can reach the page (same rule as today). A pure
`pullRequestUnread(record)` in core returns the reason or `undefined`; `pullRequestHealth` is unchanged.

### 2. Looked-up pull requests get health

Extract the body of the loop in `list` into one function `readWithHealth(repo, record, marker)`, and call it from
`get` too when the record is `open`. It draws from the same `passReads` cap, so the cap rule holds. `get` is called
outside a pass in tests, so it behaves as its own pass there (as `list` already does).

### 3. The line in the screens

`PullRequestLine.tsx` (shared by Threads rows and Board) renders the not-read line where the chip goes, using
`pullRequestUnread`. Same slot, same height, no animation; the reason goes in `title` and a visually hidden span, so
it works on touch and for screen readers. Text and look wait for the UX designer's drawing (task 2.1). No change to
`needsYou`, the alert, or the counts: the line is only a leaf of the row.

### 4. "Ready to merge" list

`readyToMergePullRequests` already requires clean and passing. Add `unreadCount` = open, non-draft pull requests with
an `unread` reason; the pill's list shows "N not read" when it is above zero. No change to the pill's number.

### 5. Out-of-date page

In the web store keep `loadedVersion` = the first `snapshot.version` the page ever saw, and `pageStale` = a later
snapshot's version differs from it and neither is "dev". A small `NewVersionLine` (top bar, same quiet style as the
update notice) shows when `pageStale`; Reload calls `window.location.reload()`. The check is a pure function
(`isPageStale(loaded, current)`), tested without a browser.

Why not a build id baked into the page: it needs a build-step change and a new field in the snapshot, while the
release folder name the office already reports does the same job. Why not an automatic reload: a reload can drop a
half-typed chat message or an open card (sign-off point 2).

### Trade-offs and SOLID

- One rule per concern: the reader says why, core decides what to show, the line only draws. The reader depends on
  nothing from the page (dependency inversion), and adding a reason is a new value, not a new branch in the screens.
- The cap stays shared, so look-ups cannot exhaust the hourly GitHub allowance faster than today.
