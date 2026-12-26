# Proposal: Release cards clean themselves up

## Why

A project can end up with several Release cards that all look alive, although only one of them matters. In one
recent case the Threads list showed a stopped card for a version that was never published, plus two stopped cards for
the next version (one from an earlier request, one from a resend), all asked by Rosa. The owner had to open all
three to work out which one was real, and the older ones could never be released anyway.

The office already closes a card whose own version is published (release-board) and keeps one open card per project
(release-requests), but it leaves these cases behind:

- A newer request for a project does not retire the older card; a stopped card for an earlier version stays beside it.
- Publishing a version does not close the cards of the versions that came before and never went out.
- A stopped card for a version older than the latest release stays until someone presses **Not now**.
- A resend can leave a second card for the same version.
- Nothing ever retires a stopped card that nobody touches.
- History says what was published, but not why a card went away.

## What changes

- **One live card per project, always the newest.** A new request for a project replaces any older unfinished or
  stopped card for that project. The old card moves to History marked "Replaced", never left open beside the new one.
- **Publishing sweeps.** When a version is published, every older card for that project that did not publish closes
  as "Superseded by vX".
- **Old stopped cards close themselves.** A stopped card for a version older than the project's latest release
  closes by itself.
- **A resend reuses the card.** When the Release keeper asks again for the same version, the existing card is
  refreshed instead of a second one opening.
- **Untouched stopped cards expire.** A stopped card nobody touches for a short period moves to History as "Expired".
- **History gives the reason.** Each card that leaves says one plain word: Published, Replaced, Superseded or
  Expired, with the version it points to where there is one.
- All of this is quiet: no sound, no Needs you entry, no Chat line. Nothing on GitHub is published, edited or deleted.

## Out of scope

- Deleting draft releases on GitHub (two older drafts exist); the office only changes its own cards. A separate
  question in the design asks whether to offer that later.
- Changing what a card can publish, the checks, or who approves. Only the owner's press still releases.
- Held notes (the Not now list) and unknown-thread requests, which already have their own rules.

## Sign-off points for the owner

1. A newer request replaces an older card, even one the owner has edited (edited notes are not carried over).
2. A stopped card expires after three days untouched.
3. Open questions at the end of the design.
