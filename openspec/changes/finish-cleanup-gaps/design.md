# Design

- One rule decides archiving (`archiveReasonOf`). Rows in line become candidates that wait, with the time of the
  thread's latest note; rows in line with a pull request keep no time, so only that pull request settles them.
- The grace after a merge (`MERGE_GRACE_MS`, 15 minutes) matches the release row grace; a later change can share the
  constant when both are on main.
- `withHeardRepos` adds repositories from notes to the saved list: plain `owner/name` only, none twice, at most 10.
  The read token is used as before and is never shown.
- `pullRequestToShow` picks among the noted pull request and the others on the thread's branch in the same
  repository. Rows join a feature by its name, so a feature row is titled by the feature, by design; the thread's
  own name shows on rows that belong to no feature.
