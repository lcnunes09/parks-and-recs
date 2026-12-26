# Design: Release cards clean themselves up

## How this fits what exists

This change extends three things already in place. It does not duplicate them.

- **release-board** already closes a card whose own version is published ("Already published"), keeps History short,
  and removes held notes that become settled. This change adds the cases it left: older cards, stopped cards and
  untouched cards, plus a reason on every History line.
- **release-requests** already keeps one open card per project (a second request is told the card is open) and has a
  relay status word "replaced" for a request that a newer request took over. This change retires the old *card* too,
  and reuses the card on a resend.
- **rosa-connect-new-repos** and **release-github-reads-retry** (both merged specs, not yet built) change when a card
  stops and why. They do not touch card life, so there is no overlap; the stop reason they write is what History keeps.

## Terms (product words to code words)

- A card is a release entry (`ReleaseEntry` in `apps/server/src/release/release-desk.ts`) with state `ready`, `stopped`,
  `held` or `done`. "Live" means `ready` or `stopped`.
- "Settled" is the existing rule in the Releases view: in the publish record, or not newer than the project's latest.
- History is the existing `release_history` table in `history.ts`.

## Approach

One small piece, `ReleaseCardTidy`, owned by the release desk. It is a pure function of (live entries, latest published
per repo, now) that returns a list of closings: `{ entryId, reason, byVersion? }`. The desk applies them. Pure in, list
out keeps it testable with a fixed clock and no database, and keeps the rules in one place instead of spread across
the request path, the publish path and the board view.

It runs at four moments, always with the same function:

1. **A new live entry opens** (rule: replace). All older live entries for that repo, except one in `publishing`.
2. **A publish is recorded** (rule: supersede), by a card or seen from GitHub.
3. **The Releases view is built** (rule: older stopped card closes, rule: expiry). The view already computes settled.
4. **Office start** (same as 3, so a long-off computer cleans up once).

Each closing writes one History row through the existing history writer with a new `result` word: `replaced`,
`superseded` or `expired` (the `published` word already exists). The reason a stopped card had stays in the existing
`reason` column, and the version it points to goes in a new nullable `byVersion` column added the same way
`askedAt` and `thread` were (check the columns, then `ALTER TABLE`).

**Expiry clock.** A new `touchedAt` on an entry, set on open, on Check again, on edit and on resend refresh. Expiry
reads `touchedAt` for stopped entries only. The constant (three days) sits with the other release limits.

**Resend reuse.** The ask path looks for a live entry for the same repo before creating one: same version, or no
version asked, refreshes it (stopped: runs the checks again, which already exists as Check again); a different
version goes to the replace rule.

**Relay status.** `replaced` already exists in `RELEASE_REQUEST_STATUSES`. Add `superseded`; `expired` already
exists. They are plain words only, so the leak-proof rule (status word, public link, short reason) holds.

**Never touches GitHub.** The tidy function has no GitHub port. A test passes a port that throws on any call.

## Trade-offs in plain language

- **Replace at open versus sweep later.** Replacing at the moment the new card opens means the owner never sees two.
  A later sweep alone would leave a window where both show. We do both: at open for rule 1, at view for the rest, so
  a missed event is repaired the next time anyone looks.
- **Why expiry skips ready cards.** A ready card is waiting for the owner's answer; retiring it behind her back would
  hide something she may still want. A stopped card is already something she can do nothing with except retry.
- **Why History, not delete.** History is how she learns what happened. Deleting the card would be silent and she
  could not tell a replaced card from a lost one.

## SOLID notes

- Single responsibility: the tidy function decides, the desk applies, the history writer records.
- Open for extension: a new reason is one more word and one more rule in the tidy function.
- Dependency inversion: the clock and the list of latest versions come in as inputs; nothing reads a real clock or GitHub.

## Test strategy (test first)

Table tests on the pure function with a fixed clock: every scenario above becomes a row. Then one desk test per
moment (open, publish, view, start), one history test per reason word, one ask test for resend reuse, one relay
status test for each word, and one test that a throwing GitHub port is never called.

## Open questions for the owner

1. **How long before an untouched stopped card expires?** Recommended: three days, long enough for a weekend, short
   enough that nothing sits for a week. Alternative: one day, or one week.
2. **Should a replaced card keep the owner's edited notes?** Recommended: no. A new request means the version and
   commit moved, so old notes may describe the wrong changes. The new card builds its own notes. Alternative: carry
   the edit across with a "carried from the earlier card" mark.
3. **Should a ready card (waiting for the owner) ever expire?** Recommended: no. It stays until she answers or a
   newer card replaces it. Alternative: expire after seven days with a quiet line.
4. **Should the office offer to delete the old draft releases on GitHub?** Recommended: not in this change. Only the
   owner may delete on GitHub, and a draft is harmless. Alternative: a later proposal with a button, always asking first.
5. **Should History keep replaced, superseded and expired lines as long as published ones?** Recommended: yes, the same
   limit, so one rule covers all, and they use the quiet look so they never crowd out real releases.
