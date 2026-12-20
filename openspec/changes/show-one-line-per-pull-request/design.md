# Design: one line per pull request

## Context

- A thread's note carries one pull request address (read from `gh pr create` or the equivalent API output) and the
  session keeps only the last. `pullRequestToShow` and the branch rule pick one newest open pull request.
- Health chips (`pullRequestHealth`) are read per pull request, at most 20 open ones per pass, each at most every 2
  minutes (see `show-pull-request-health`).

## Decisions

1. **Keep a small list.** A thread's note state holds `pullRequests: PullRequestRef[]` (repository, number, optional
   step), up to 5, deduplicated by `owner/repo#n`, newest kept. The existing single address is migrated into the
   list. The address check and allow-list are unchanged.
2. **One pure function builds the lines.** `pullRequestLines(refs, readings, branchMatches)` returns `{ open: Line[],
   ended: { merged, closed }, spansRepos }`, open newest first. The cap of 3 is applied by a second pure function
   `capLines(lines, expanded)` returning the visible lines and the tail counts. Row and Board both render its result, so
   they cannot disagree.
3. **Branch rule feeds display and Archive, never approvals** (as in PR 405): `branchPullRequest` entries join the list
   but are not used to create asks.
4. **Stage track.** The current step is the step of the newest open reference that names one; steps of merged
   references are done; the result is `max(previous current, computed)` so it never moves back. No named step falls back
   to today's stage.
5. **Her list.** `needsYouQueue` groups open pull requests by thread: one entry, `look-at-pull-requests` with a count and
   the newest open as the "Show me" target. "Ready to merge" wording is applied when `every(open, ready)`.
6. **Settling.** The Archive rule asks "are all known pull requests ended" instead of looking at one.
7. **Reading budget.** The per-pass cap of 20 is shared and ordered newest open first across threads.
8. **Rendering.** The tail line and folded line are real buttons with full accessible names; open state is local to the
   row. Lines never animate; row scrolling uses the existing panel scroll box.

## Risks

- A pull request opened elsewhere stays invisible until reported; stated in the proposal.
- Ordering is by newest, not merge order; no kind labels are shown.
