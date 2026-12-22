# Proposal: Say when a pull request's checks could not be read, and when the page is out of date

## Why

Two silent gaps can make the office look more certain than it is.

1. **A pull request badge with no status can mean three different things.** The office shows "Checks failing",
   "Checks running", "Needs an update from main" or "Ready to merge" only when it managed to read the pull request.
   When it could not (the read token cannot see that repository, the token has no permission to read checks, the
   detail read failed, or the pull request is older than the newest ones and was only looked up as open or closed),
   the badge simply shows nothing. Nothing on the row tells "all fine" apart from "not read". A pull request with
   failing checks was merged because the office showed nothing and the failure was not visible anywhere else.
2. **The page can be older than the office behind it.** After an update, the release number at the top changes
   at once, but the page itself keeps the screens and rules it loaded earlier. Things then look unchanged or wrong
   until the page is reloaded by hand, and nothing says so.

## What changes

- **A badge with no status says why, quietly.** On a Threads row and on a Board card, a pull request the office
  could not read shows one short grey line next to the badge, "Checks not read", as plain text with a dotted-circle
  icon (not a chip). Its reason is one of four fixed sentences on hover, focus or tap: the token cannot see this
  repository, the token cannot read checks, the read failed, or the pull request is not read yet. It never says a
  pull request is fine when it was not read, and it shows only for open pull requests that are not drafts.
- **Quiet by rule.** The line is never counted in Needs you, never sets off the lantern, siren or any sound, and
  never changes a row's height when it comes or goes (it takes the place of the status chip).
- **Older pull requests get a health reading too.** A pull request that fell outside the newest ones and is looked
  up on its own is read for conflicts and checks as well, inside the same limit on reads per pass, so it does not
  stay without a status for ever.
- **"Ready to merge" never overstates.** The list of pull requests ready to merge counts only pull requests whose
  checks were really read. A pull request whose checks were not read is not in that count. When some were not read
  and at least one is ready, the list ends with a quiet "N not read"; with none ready the pill stays hidden.
- **The page tells you when it is out of date.** When the office reports a different release than the one the page
  was loaded under, a quiet note floats at the top of the page saying "A new version is ready", with a Reload button. The page
  does not reload by itself (see sign-off point 2). While the Chat box has text, the note adds that the unsent
  message will be lost; otherwise it does not.

## Out of scope

- Reading more pull requests in bulk, or raising the limit on reads per pass.
- Changing which token permissions are needed, or how the token is set up.
- Merging or blocking a merge on the owner's behalf; the office stays read-only.
- Any sound, lantern or Needs you entry for these hints.
- Reloading the page on its own.

## Sign-off points

1. **Wording.** "Checks not read", with the reason on hover, focus or tap. Approved as drawn (section 27 of
   Team Area Threads); short, no alarm colour.
2. **Reload: a notice, not an automatic reload.** Approved as drawn: an unexpected reload can lose a half-typed
   chat message or an open card.
3. **"Ready to merge" counts only pull requests whose checks were read**, and says "N not read" only
   inside the list. Approved as drawn; an unread pull request must never look ready.

## Capabilities

### Modified Capabilities

- `office-view`: the not-read line, the "Ready to merge" count rule, and the out-of-date page notice
- `work-pipeline`: looked-up older pull requests are read for health, and a reading says why it has no status
