# Design: A cleaner Release board

## Context

- The release door's `publish` runs every check again before it creates a release. The `new-version` check in
  `apps/server/src/release/checks.ts` reads `existingTags` from GitHub and stops with "<version> already exists."
  (`release-door.ts`, `github-api.ts`). `release-door.test.ts` covers a second publish of the same version. GitHub
  itself also refuses a duplicate tag, which the door turns into a `GitHubRefusal` (a refused history line).
- **Finding, a limit worth knowing:** `existingTags` is one page (`per_page=100`) of tags. A project with more than
  100 tags could hide an old version from this check; the board's own "settled" rule (below) does not depend on it,
  and GitHub's refusal is the last line. The Builder adds a test for the board rule, not a change to the door.
- The record of what was published is `release_history` (`history.ts`, rows with `action = publish`,
  `result = published`, plus the thread column added by `finish-release-row-when-published`).
- The board is `apps/web/src/panels/ReleaseBoard.tsx`, fed by the releases view from the server (`releases.ts`,
  `release-asks.ts`, `ask-book.ts`). Install statuses come from `install-watch.ts`.

## Decisions

1. **One pure rule, `isSettled(repo, version, published)`, in core.** Input: the project's published versions from
   the record (and the latest, taken from the record's highest version in that repo). Output: true when the version
   is in that set or is `<=` the highest when both parse with `VERSION_STYLE`. A tag that does not parse is never
   "not newer", so only the record can settle it. Compared per repository, never across.
2. **The server decides, the web draws.** `releases.ts` computes settled-ness once and sends the lists already
   filtered (held, requests) plus a `latest` block per repo. The web never re-derives it, so the board, the request
   block and the card cannot disagree.
3. **Held and requests are filtered when read and when a publish lands.** A publish event re-runs the filter, so a
   held entry leaves by itself without a poll. Leaving is silent: no history line, no sound.
4. **Settled requests close at pickup and on change.** The ask-book closes them with the status "already published"
   (a new plain status word for the asker), and increments the refused-today count. Expiry and the cap stay.
5. **The card.** When the card's version becomes settled, the server marks the entry `settled` with the publish time.
   The web removes the buttons, shows the line and sets a ten second timer, then asks the server to close the
   entry. The close is idempotent, so two windows are safe. Reduced motion: no fade, the card simply goes.
6. **Latest block.** Built from the record (version, time, link) and the install watch (per computer line). The
   four statuses are the existing ones; no new reading of GitHub.
7. **History.** The server sends the latest plus the three before it and the count of the rest (`olderCount`); the
   "Show older" press asks for the stored limit (the existing 100 row cap). The control is a `button`.
8. **Fail safe.** If the record cannot be read, nothing is filtered and nothing closes; the door still refuses.

## Security

The closing paths never call GitHub and never publish. The request block's words are fixed text; only the short
thread id and version, already validated, are interpolated, and they render as text.

## Archive order

The four earlier release changes are not archived yet. The Release keeper archives `rosa-releases-any-project`,
`release-request-via-relay`, `show-when-release-is-ready` and `finish-release-row-when-published` first, then this
change. Because "Strangers never open a card by themselves" is modified here, archiving this change before
`release-request-via-relay` would fail; the order above avoids it.
