# Proposal: Show one line for each pull request of a thread

## Why

A thread often has more than one pull request: a spec pull request and later its build, or a build and a fix. A row
and a Board entry show only one badge and one status chip, so the owner cannot see the other pull requests or tell
which one needs her. The office is also built to remember only the last pull request a thread reported, so the
others are lost. This change gives each pull request its own line with its own status, without making rows tall.

## What Changes

- **One line per open pull request**, newest first, each with its own badge and its own status chip (including
  "Checks running"). A thread with one pull request looks exactly as it does today.
- **Ended pull requests fold away.** Merged and closed ones become one quiet line such as "1 merged" or "2 merged · 1
  closed", which opens in place when tapped and closes again. They carry no status.
- **A cap of 3 lines** under the title. With more, the last line says "+2 more open · 1 merged" and opens the rest
  in place. The Threads panel never grows; a tall row makes the panel scroll sooner, and the owner can drag the split.
- **One Thread link per row.** It still opens the thread. Each badge opens its own pull request.
- **The stage track follows the newest open pull request** when its step is known. A merged step is done. A fix pull
  request opened after the build merged never moves the track back.
- **On the owner's list, two open pull requests are one ask.** It counts once in Needs you, the lantern and the tab
  count, reads "Look at these 2 pull requests", and "Show me" opens the newest open one. "Ready to merge" replaces the
  chips only when it is true for every open line.
- **The repository name** shows after the number only when a row's pull requests span repositories.
- **The office remembers more.** It keeps up to 5 pull requests a thread has reported (today it keeps only the last)
  and also adds pull requests found on the thread's own branch in repositories it reads.
- **A thread settles only when every one of its pull requests has ended.**

## Honest limits

- The office learns of a pull request only from what the thread reports (a command that printed its address) or from
  the thread's own branch in a repository it reads. A pull request opened elsewhere, on another branch or in an
  unread repository stays invisible until the thread reports it.
- It cannot tell which pull request is the spec and which the build, or that one is stacked on another, so a line
  carries a number and a status, never a kind label, and the order is newest first, not merge order.
- A pull request in an unread repository has no known state: a plain badge, no status, counted as open.

## Out of scope

- Kind labels, stacking, or advice on which to merge first.
- Reading pull requests the thread never reported and that are not on its branch.
- Any change to what the status chips mean, or to how often GitHub is read, beyond sharing the existing cap.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: rows and Board entries list a thread's pull requests, one line each, with a cap and a folded tail.
- `for-you`: two open pull requests of one thread are one ask.
- `work-pipeline`: a thread's several pull requests are remembered and read.

## Impact

- Builds on `show-pull-request-health` (chips, including "Checks running", PR 408) and replaces the "newest open
  pull request" rule of `finish-cleanup-gaps`: a row now shows all of them, not only the newest.
- No new data leaves the computer and no new GitHub permission is needed. No tokens: no model is used.
- Drawn as section 23 of the Team Area Threads page; approved with all five recommended choices.

## Sign-off points

1. Ended pull requests fold into one quiet line. 2. Cap of 3 lines then a counted tail line. 3. Two open pull
requests are one ask, counted once. 4. The stage track follows the newest open pull request and never moves back.
5. The repository name shows only when a row spans repositories. All five were approved as recommended.
