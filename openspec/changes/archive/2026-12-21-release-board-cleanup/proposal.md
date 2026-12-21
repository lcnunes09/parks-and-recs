# Proposal: A cleaner Release board

## Why

The Release board is meant to answer one question first: what is the latest release that is out, and does each of
my computers have it? Today it answers that badly. A version that was already published can still sit under
"Held" with a **Release this now** button that can only fail. The latest release shows twice, once as held and once
at the top of History. A request from a thread the office does not know can stay on the board for a version that is
long out, under words that are hard to follow ("recognised", "opens by itself"). History keeps growing without end.
And a Release card can stay open for a version that already exists, offering buttons that cannot work.

## What Changes

- **One "Latest release" block per project.** It shows the version, when it went out (in the computer's own time
  zone), a link to it, and one quiet line for each computer the office has heard from: **Installed**, **Ready: run
  parks-update**, or **Building the install file**. A project with no release yet shows no such block.
- **A shared idea of "settled".** A version is settled when the office's own record shows it was published in
  that project, or when it is not newer than that project's latest release. Versions are compared inside one
  project only, because each project numbers its releases on its own.
- **A settled version never offers Release.** Held versions, requests and the Release card all follow this one
  rule. A held version that becomes settled leaves the Held list by itself and quietly; the record and History
  already tell its story.
- **History is short.** It no longer repeats the latest release. It shows the three releases before it, newest
  first, and a **Show older (N)** button for the rest.
- **The "asked, not recognised" block becomes "Unknown thread asked for a release".** It reads: "A thread asked for
  a release, but your office has not seen it before. Nothing is released unless you open the card and press
  Release." It has two buttons, **Look at the card** and **Dismiss**. It shows only while the request is for a
  version newer than the project's latest; a request for a settled version closes quietly and is only counted as
  refused in the Control tower.
- **A Release card closes itself when its version already exists.** If the office learns that the version on an
  open card is settled, the card drops Release and Not now, reads **Already published** with the publish time and
  an **Open release** link, and closes after 10 seconds. It never joins Needs you and makes no sound.
- **Empty sections stay out.** Held, the unknown-thread block and History show no heading when empty. **Now** always
  shows, saying "Nothing waiting for you."
- **A second line of defence stays.** The release door keeps refusing a version that already exists.

## Impact

- Specs: new capability `release-board`; changes to `release-requests` (the unknown-thread block and its words,
  plus one new rule for settled requests).
- No change to who may release, to approvals, or to what the owner must press: nothing is ever published without
  her own Release press.
- Nothing is read from GitHub beyond what the office already reads. Nothing new is stored.

## Drawing

Section 26 of the Team Area Threads page, approved with all recommended choices. The pictures are in
`docs/design/release-board-cleanup/`.

## What this change builds on

The earlier release changes are all still open changes, not yet archived: `rosa-releases-any-project`,
`release-request-via-relay`, `show-when-release-is-ready` and `finish-release-row-when-published`. The Release
keeper archives them first and this change after them (see `design.md`).
