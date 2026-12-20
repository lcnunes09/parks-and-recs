# Design: pull request health on rows

## Context

- `read-pr-state-for-phases` added a read-only reader (`githubPullRequestSource`) and a watch (`PullRequestWatch`).
  Today it makes one `GET /repos/{repo}/pulls?state=all` call per listed repository and keeps five things per pull
  request (repository, number, branch, state, time it ended).
- That list call does not say whether a pull request merges cleanly, and does not carry check results. GitHub
  returns both only from other read calls.

## Decisions

1. **New fact, still small.** `PullRequestRecord` gains an optional `health`: `{ merge: "clean" | "conflicts" |
   "unknown", checks: "passing" | "failing" | "running" | "unreadable" }`, present only for `open` (not draft)
   records. Nothing else is kept (no check names, logs, titles or authors), the same minimisation as before.
2. **How it is read (all `GET`).** For each open non-draft pull request: `GET /repos/{repo}/pulls/{n}` for
   `mergeable` and `mergeable_state` (needs Pull requests: read, already granted), then `GET
   /repos/{repo}/commits/{head_sha}/check-runs` (needs Checks: read) and `GET
   /repos/{repo}/commits/{head_sha}/status` (needs Commit statuses: read). `merge` is `conflicts` when
   `mergeable_state` is `dirty`, `clean` when GitHub says it is mergeable, otherwise `unknown`. `checks` is
   `failing` if any run concluded failure, timed out, cancelled or action-required, or a status is failure or
   error; `running` if any run or status is not finished (queued, in progress or pending); `passing` only when at least one finished and all
   finished ones succeeded, skipped or neutral. A repository with no checks at all reads as `passing` (nothing to
   wait for), so a project without CI can still show "Ready to merge", and never as `running`: the office does not
   claim checks it has not seen.
3. **GitHub computes "mergeable" lazily.** Right after a push it can answer `null`. That reads as `unknown`, shows
   no status, and is asked again on the next reading (not retried in a loop).
4. **A token that cannot read checks.** A 403 or 404 on check runs or statuses only (the pull request read worked)
   sets `checks: "unreadable"` and a per-repository flag the Control tower card shows. `pullRequestHealth` never
   returns `failing` or `ready` for `unreadable`, but still returns `conflicts`. This keeps the existing rule that a
   refused token means "not connected" for the pull request read itself.
5. **Pure function in core.** `pullRequestHealth(record) => "conflicts" | "failing" | "ready" | undefined`, with
   conflicts first, then failing, then running, then ready (`merge: clean` and `checks: passing`). Drafts, `unknown`, `running`
   and `unreadable` return undefined for the parts they cannot vouch for. The screen only renders this result, so
   there is one place to test the rules and Board and the Threads panel cannot disagree.
6. **Cost and pace.** The list call stays once a minute with the existing back-off. The extra detail reads run for
   at most 20 open pull requests per reading, and a given pull request is re-read at most every 2 minutes unless
   the list says it changed (head commit or updated time). That is at most 3 extra calls per pull request, far
   under the 5,000 requests an hour a token gets. The `x-ratelimit-remaining` and `retry-after` headers are
   honoured: below 500 left, detail reads drop to once every 10 minutes; at 0, they wait for the reset. When
   this happens the last statuses are kept until the existing "old" rule (three failures) hides them.
7. **Same freshness rule as everything else.** Statuses come only from a reading that is not marked old; `old` or
   `not_connected` returns no status, so a stale "Ready to merge" cannot show.
8. **Where it is joined.** The reading carries `health` on each record; the row and the Board card look up their
   pull request by the same `owner/repo#12` key the badge uses, so every row with that badge shows the same status.
   A merged or closed record never has `health`.
9. **Not counted.** `needsYouQueue`, the tab count, the lantern and the sound never read `health`. The only
   connection to her list is the wording of an existing "look at this pull request" line, which reads "Ready to
   merge" when `pullRequestHealth` says `ready`. A test pins that no status changes any count.

10. **Where it is drawn.** Row and Board share one small "pull request line" element (badge, then chip) so the
    two cannot drift. The line is rendered for every record that has a pull request badge, with or without `health`,
    which is what keeps row height still when a chip comes and goes. Board has no pull request badge today (its
    Threads view is a table of teammates with a "Doing now" column and a card per teammate on a phone), so the
    badge is new there and the build checks the built Board before starting task 2.1a. Archived rows render the badge
    only.
11. **Chip behaviour.** A plain element, not a link or button: no tab stop, no title attribute. The line is one
    accessible phrase ("PR 243, Ready to merge") with no live region, so a change is silent. Icons are inline and
    decorative. Colours are tokens (slate, sand, soft green, each with a light and a dark value) kept clear of the
    orange used for Needs you; the drawing's contrast figures are the floor. The line wraps, and the chip text
    never uses an ellipsis.
12. **Not repeated on her list.** The row component skips the chip when its own ask line already reads "Ready to
    merge" (derived from the same `ready` result that rewords the line), so there is no second source of truth. For
    `conflicts` and `failing` the chip shows even on such a row.
13. **The unreadable-checks note.** One note per "Pull requests on GitHub" card, listing every repository whose
    `checks` read is `unreadable`, built from the per-repository flag in decision 4. It is never an ask. It refers
    to `docs/github-read-token.md` (task 3.1).

14. **Checks running (section 22).** `pullRequestHealth` gains `running`, returned when `merge` is not `conflicts`,
    `checks` is `running` and nothing failed. It carries no count: the reader keeps only the `running` verdict, so the
    screen cannot show "N of M". The chip is the same element as the others with a dashed edge, a still clock icon
    and slate tint (no animation of any kind). Each record keeps the time of its reading; the line adds "· read N
    min ago" only when that is over 5 minutes and the existing old rule has not yet hidden it. On her list the
    ask line is untouched for `running` (only `ready` rewords it); the chip shows on that row. The Control tower note
    from decision 13 also names "Checks running" among the statuses that cannot show.

## Security

Read-only token with the minimum scope: Pull requests and Metadata (already), plus the optional Checks and Commit
statuses, all read-only. Only `GET`. No title, body, check name, log or author is read into the office, so nothing a
pull request or a check says can reach it or steer it. The new addresses are built from the validated `owner/name`
and an integer number and a 40-character commit id only. The token is never logged or sent to the browser, as before.

## Risks

- Fork pull requests: a check that runs only on the fork shows as running or not at all; the office shows no status
  rather than a wrong one.
- Required checks vs all checks: "Checks failing" counts any failed check, including ones that do not block the
  merge. This is deliberate and simple; a later change could read only required checks.
- Merge queue or branch rules that block a merge for other reasons (needs approval) are not read, so "Ready to merge"
  means checks passed and no conflicts, not that GitHub will allow the button.
