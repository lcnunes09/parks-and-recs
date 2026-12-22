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
`pullRequestUnread`. Same slot, same height (about 18 px), no animation. The drawing (section 27 of Team Area
Threads, project file `designs/pr-unread/index.html`) fixes the details:

- Plain muted text with a dotted-circle icon, no fill and no edge; it is not a chip.
- The four reason sentences are fixed strings in one table in core, keyed by the reason value.
- The line is a `button` named "Checks not read: <reason>" (at least 24 px tall, 8 px of space above and below on
  a phone). The bubble opens on hover and keyboard focus, on tap on a phone, and closes on a tap elsewhere or
  Escape. It is positioned over the next row, so no height changes. The same words are in the accessible name.
- Board shows the same line under "Doing now", where the chip would be; today's Board shows nothing there.
- Only open, non-draft pull requests. A pull request with conflicts keeps its conflicts chip.
- In a thread with one line per pull request (section 23) each open line has its own note; the folded tail does not.

No change to `needsYou`, the alert, or the counts: the line is only a leaf of the row.

### 4. "Ready to merge" list

`readyToMergePullRequests` already requires clean and passing. Add `unreadCount` = open, non-draft pull requests with
an `unread` reason; the pill's list ends with a plain "N not read" line (dotted icon, not a link) only when `unreadCount` is above zero
and at least one pull request is ready. With none ready the pill stays hidden and the note is not shown. The pill's
number counts only read pull requests.

### 5. Out-of-date page

In the web store keep `loadedVersion` = the first `snapshot.version` the page ever saw, and `pageStale` = a later
snapshot's version differs from it and neither is "dev". A small `NewVersionNote` floats at the top centre of the page (full width under the top bar on a
phone) over the office view, so no panel moves. It has a status role (polite), takes no focus, and has no Dismiss.
Reload is the same outlined pill as Dismiss (28 px tall, 44 px tap area on a phone) and calls
`window.location.reload()`. A second line, "Your unsent chat message will be lost.", shows only while the Chat box
has text. The check is a pure function
(`isPageStale(loaded, current)`), tested without a browser.

Why not a build id baked into the page: it needs a build-step change and a new field in the snapshot, while the
release folder name the office already reports does the same job. Why not an automatic reload: a reload can drop a
half-typed chat message or an open card (sign-off point 2).

### Trade-offs and SOLID

- One rule per concern: the reader says why, core decides what to show, the line only draws. The reader depends on
  nothing from the page (dependency inversion), and adding a reason is a new value, not a new branch in the screens.
- The cap stays shared, so look-ups cannot exhaust the hourly GitHub allowance faster than today.
