# Design

This is the only technical part. Product language lives in the proposal and the spec.

## Why the row never finishes today

Three facts together:

1. **Ship is the last step.** In the feature fold (`packages/core/src/work/features.ts`) a step is "waiting" only if a
   next step exists (`next !== undefined`), and it is "approved" only by a tap or by a merged pull request. The
   release row's Ship step has neither, so nothing ever ticks it.
2. **Archiving needs `waiting`.** `archiveReasonOf` (`packages/core/src/work/open-items.ts`) returns early for work
   that is not waiting. A row whose thread has answered is in state `replied` ("Has an answer for you"), which is
   not `waiting`, so it can never go to the Archive, not even after the 4 quiet hours.
3. **Nothing links a release to a row.** The release door's history (`release_history`) has repo, version, result and
   time, but no thread. The card has `askedBy.thread` (the asker's session id), but cards live in memory and a
   restart forgets them.

## What decides: the release door's own record

Three candidates, one chosen.

| Source | Good | Bad |
| --- | --- | --- |
| **Release door history** (chosen) | Written only after GitHub accepted the publish; persisted in SQLite; works offline and with no token; zero new calls; nothing to refuse. | Does not see releases made outside the office (accepted, out of scope). |
| Pull request reader (`PullRequestWatch`) | Already polling. | Reads pull requests only. A release has no pull request. Using it would mean a new GitHub path and a new token permission. |
| Release read (`GET /releases/tags/{tag}`, used by `show-when-release-is-ready`) | Would also see releases made by hand. | A network call that can fail or be refused; says nothing about which thread asked; and it would make the row depend on GitHub being reachable. Kept for the install status only. |

So: **publish truth = `release_history` row with `action = 'publish'` and `result = 'published'`.** `drafted`,
`stopped` and `refused` never finish a row. This is the same shape as "a merged pull request approves its step":
one fact, from the place that cannot be wrong about it.

## Tying a publish to a row

Add one nullable column to `release_history`: `thread TEXT` (the asker's session id, copied from
`ReleaseEntry.askedBy.thread` when the entry has one). It stores an id the office already holds, never the line the
thread wrote or any note text, so the history stays safe to read.

Selection, in order, by a pure function `releaseFor(row, publishes)`:

1. **Exact:** a publish whose `thread` equals the row's session id and whose `repo` is the row's project repository.
   If the row's thread asked for a specific version, `version` must match too (this is how "several releases the
   same day" and "replaced request" stay separate).
2. **Only candidate:** a publish with no `thread` (card opened on this computer) ties to a Ship-step row in the same
   repository only if exactly one such row is open. Zero or two or more: no tie, no guess.
3. Otherwise no tie.

The row's repository comes from the project mapping the office already keeps for the release list (the same
allow-list the door uses), so a publish for another repository can never match.

## What the fold gains

A set of published releases per feature, passed to `viewOf` next to `merged`:

```
published: ReadonlyMap<string /* project/feature */, { version: string; at: number; link?: string }>
```

- In `viewOf`, a feature whose current stage is Ship and that has an entry in `published` is `shipped`: the Ship step
  is marked done (a new optional `done` flag on `FeatureStep`, set also for steps whose pull request merged, so the
  trail and the tick share one idea), and `waiting` and `readyFor` stay undefined.
- `featureCandidate` gains `publishedAt?: number`, and `archiveReasonOf` gets a fourth reason:
  `ArchiveReason = "merged" | "closed" | "ended" | "quiet" | "published"`.
  The early return `if (!item.waiting) return undefined` becomes
  `if (!item.waiting && item.publishedAt === undefined) return undefined`, so a replied row with a publish does
  archive, and nothing else changes for work that is not waiting.
- Order of reasons: a publish wins over "quiet", because it is the real reason; a closed or merged pull request on the
  same row is checked first as today.
- **Coming home.** The existing "news after" rule applies with a grace window:
  `newer = lastNewsAt > publishedAt + RELEASE_GRACE_MS` (15 minutes). A new request from the thread (a later
  `release_history`/request for the same thread) clears `publishedAt` for the older publish by definition: the row's
  current publish is the newest one tied to it.
- `archiveReasonWords("published")` gives "Published " + version (the version travels with the archived item, so the
  words function takes the item, not only the reason); the Archive filter list gains "Release published".

## What a row says before it finishes

The row's state words come from the release request status that already exists (`release-requests`): waiting for the
computer, card open ("Release is waiting for you"), not now ("Release on hold"), stopped (the card's reason),
draft ("Saved as a draft"), expired, dismissed. These use the existing status values; this change adds only the
mapping from status to the row's words, in the web office model next to `thread-panel.ts`. Product wording is in the
spec; the exact strings are covered by tests.

## Install status stays separate

`install` (from `show-when-release-is-ready`) is a field on the card and on the Releases table. The row reads only
the publish record, so a slow or failed build, or a read refused by GitHub, never changes it. The two features share
no code beyond the release id.

## Restart and offline

- Restart: `release_history` is SQLite, so the publish survives. The feature fold is rebuilt from notes plus the
  history, so the row is finished again on start with no new event.
- Offline: nothing here calls GitHub.
- Missing token / missing Rosa App: the door could not have published, so there is no record and the row stays as
  today. A token that is missing for the install-status read changes nothing here.

## Trade-offs

- **A new reason instead of reusing "ended".** "Thread ended" would be wrong (the thread may still be alive) and
  would hide the useful fact. A fourth reason is a small, additive change; old rows are untouched.
- **A grace window instead of "any news".** Without it the thread's own "done, published!" note would bring the row
  straight back. 15 minutes is a constant, easy to change, and the spec names it so tests pin it.
- **No guessing.** If two rows could match, nothing moves. A stuck row is visible and harmless; a wrong archive hides
  work.
- **One column, not a new table.** The thread id is one more fact about a publish, so it lives with the publish.

## SOLID and structure

- Single responsibility: `releaseFor` ties a publish to a row (pure, no I/O); the fold marks the step; the archive
  rule decides placement; the web model words it.
- Open/closed: `ArchiveReason` and `FeatureStep.done` grow by one optional member; existing callers keep working.
- Dependency inversion: the fold takes the `published` map as an argument, as it takes `merged`; tests pass plain data.

## Security

- Read only. Nothing new is written to GitHub, and no new route, message or permission is added.
- `release_history` gains only a session id the office already holds. No note text, no thread line, no token.
- The tie checks repository and version against the door's own allow-list and strict version pattern; a thread
  cannot finish a row for a release it did not ask for, and a request from outside (a leaked cloud key) cannot make
  a row finish, because only the door's own successful publish writes the record.
- Fails closed: unknown, ambiguous or unreadable means "not finished".

## What the build found (1.1)

- The build could not read the owner's own database from the cloud, so the real case is pinned by tests instead:
  Rosa's "Next release" row (Release keeper, cloud) with v0.17.0 published once and no asker recorded. That publish
  was made from a card the owner opened on the computer, so it has no thread. It therefore ties by the "only
  candidate" rule: one Ship row in the project, and the publish is newer than the row's first Ship thread.
- A history made before this change has no `thread` column. It is added on open and old rows read as having no
  thread, so the real v0.17.0 publish still counts.
- The row's repository is matched by the repository's name part against the project name, in lower case, the same
  comparison the release request check already uses.
- A newer request on the desk (still in memory) from the same thread cancels the older publish for that row. After a
  restart the desk is empty, so the row stays finished until the thread asks again, which is then a new card.
