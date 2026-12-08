# Proposal: One Threads panel that says which thread needs you

## Why

When something waits for the owner, the office tells her that an agent needs her, but not which thread to open
or what to do there. With several threads going at once (cloud projects, terminals, the desktop app), she has to
open each one to find the one that is stuck. Today Team and Needs you are two separate lists, and a thread shows
up as a teammate's name more than as a piece of work with a title.

The office already knows more than it shows: when an agent stopped for permission, when it asked a question and
ended its turn, the title of a named thread, the address of a cloud thread and, once the related change lands,
the pull request. This change puts that in one place.

This costs **0 tokens**: it only re-uses what the office already receives. The layout was drawn and approved in
the "Team Area Threads" prototype (https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD).

## What Changes

- **One Threads panel replaces Needs you and Team in the left column.** Each row is a thread: its title, a
  pull request badge when there is one, a "Thread" link when the office has the address, who holds it (portrait,
  role, model) and, when the office knows the steps of the work, a step track that names each step, with a
  legend under the header.
- **A thread that needs you says only what the office knows**, and nothing more:
  - **Allow this action**, with the tool's name, and **Allow** and **Not now** buttons, when answering from the
    office is available for that thread (a permission request on this computer).
  - **Asked you a question**, when the agent used an asking step and ended its turn.
  - **Needs you**, for anything else that waits for you.
  There is no invented summary of the ask, no "ready for review" text and no Approve button on a row that has a pull request. The rows
  for a thread with no role yet and a thread waiting for a teammate are the seating change's, not these three.
- **The links are at the top right of each row** (the pull request badge and one Thread link). The show-me
  change owns how they work; this change only places them. Tapping the row itself only unfolds the steps.
- **Order:** projects are listed once, the one with the most waiting on you first. Inside a project: threads
  waiting on you, then working, then quiet, then threads waiting for a teammate. Free teammates, each with a
  portrait, are listed once at the bottom, and a "Team details" link at the top opens the Teammates page.
- **Only active threads** are listed. A closed thread leaves the panel.
- **Projects collapse** with their arrow, and a small "All projects" button opens a checklist to show one project
  or several. A hidden project never hides what needs you from the tab count, lantern and jump key, which still
  count every project.
- **No separate summary count line**; each project header counts its own.
- **The panel makes room for what needs you.** It grows to fit every thread waiting on you, with no cap; chat
  shrinks to a short strip (never under two lines) and the column scrolls. On a phone, threads that need you stay
  open and the rest fold under one summary line.
- Works for any agent and any project, local or cloud.

## What the office can and cannot know today

| It knows (from events it already receives)                       | So a row can say                                   |
| ---------------------------------------------------------------- | -------------------------------------------------- |
| The thread's name, project, and where it runs                    | The title, the project header, "In your terminal"  |
| A cloud thread's address                                         | A "Thread" link                                    |
| A permission request, and the tool's name                        | "Allow this action" and the tool                   |
| An asking step was used and the turn ended                       | "Asked you a question"                             |
| Claude Code asked for you, with no reason                        | "Needs you"                                        |
| A pull request opened by the session (related change, see below) | The pull request badge                             |
| The steps of a piece of work (work pipeline)                     | The step track (only the steps it has)             |

| It cannot know                                                             | What the row does instead                 |
| -------------------------------------------------------------------------- | ----------------------------------------- |
| What a question or reply says (message text never leaves a session)        | Names the kind of ask only                |
| Whether a pull request is green, reviewed or ready to merge                | Shows the badge, never "merge" or "ready" |
| Which card or message inside a thread is the open one                      | The Thread link opens the thread          |
| The address of a terminal, desktop app or editor session                   | Shows where it runs, no Thread link       |
| Why Claude Code asked for you when it gave no reason                       | Says "Needs you"                          |
| The title of a thread that was never named                                 | "Untitled thread", project and place      |

## Out of scope

- Which teammate holds a thread, hand-overs, extras, the waiting line, the "no role yet" row, the trail data and
  the Teammates page: all belong to the role-seating change (spec PR #243). The panel only shows them, and its
  "Team details" link opens that page.
- How the row links work (badge, Thread link, no Open PR button) and what "Show me" opens: spec PR #246 and
  build PR #247. This change only places the links.
- Reading message text, following a pull request's checks or reviews, merging.
- An agent-written "what I need from you" line. It is the only way to say what a question is about, but it sends
  new content out of a session and needs its own proposal.
- Answering from the office itself (spec change `answer-from-office`); the Allow and Not now buttons appear
  only where that exists.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: the left column becomes one Threads panel that replaces Needs you and Team.

## Impact

- Screens: the left column. The approved prototype is the reference and CI design-shots must match it.
- The order of waiting items changes; the jump key, lantern and tab count read the same list.
- No new information leaves any session. Rows degrade gracefully where related changes are not in place: no
  Allow buttons without answering from the office, no badge without the pull request fact, no track without
  the work pipeline.

## Sign-off points

- The three wordings (Allow this action, Asked you a question, Needs you).
- Open point, not decided here: the For you list (replies and finished work) is not in the approved layout. It
  is left as it is until the owner decides.
- Decided: a step with no pull request (for example a prototype) shows an Approve button where the office can
  record your approval, and links to the thread where it cannot. A step with a pull request never shows Approve.
- Open point: the filter could also say how many asks wait in hidden projects. It is not drawn, so it needs a
  redraw first; for now the tab count, lantern and jump key carry that protection.
