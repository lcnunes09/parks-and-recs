# Proposal: One repository that fails does not hide the others

## Why

The office reads pull request state from every repository it knows about. Today, if any one of them cannot be
reached for three reads in a row, the whole reading is marked old. An old reading shows no check chips, no
"Checks not read" notes and no "Ready to merge" pill for any project, even ones whose repositories are fine. A
single flaky or unreachable repository can therefore make another project's pull requests look as if nothing is
known about them. Also, the check command `office:github-repos status` only tests the clone and added repositories,
so it cannot test a repository the office learned about from thread notes.

## What Changes

- Each repository carries its own connection state. A repository that cannot be reached three reads in a row is
  marked "unreachable" on its own line; the other repositories keep their chips, notes and pill entries.
- The whole reading goes old only when every repository that is not refused is unreachable.
- Pull requests of an unreachable repository say "Reading this pull request failed. The office will try again."
- A repository the token cannot see (401, 403, 404) is handled exactly as before.
- `office:github-repos status` also checks the repositories heard from notes, asking the running office for their
  names (names and words only, local, office key required), and says when the office is not running.

No new screen. The existing "Pull requests on GitHub" card gains one more fixed wording for the new state.
