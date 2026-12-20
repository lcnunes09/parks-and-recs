# Proposal: Show on a pull request's row when it needs an update, fails its checks, is running them or is ready to merge

## Why

A thread row that has a pull request (for example "PR 361", "Working · Running a command") only says what the
agent is doing. It does not say how the pull request itself is doing. A pull request can have fallen behind the main
line of work and show merge conflicts, or can be failing its automatic checks, and the owner finds out only when she
opens GitHub. The opposite is also hidden: when a pull request is finished, green and clean, nothing says it is safe
to merge. The office already reads each pull request's state, read-only, to move finished work along. It can read
this one more piece of the picture and say it quietly on the row.

## What Changes

- **One quiet status chip right after the pull request's badge**, shown only for an open pull request that is not a draft:
  - **Needs an update from main**: the pull request has merge conflicts with the main line of work.
  - **Checks failing**: one or more of its automatic checks has failed.
  - **Ready to merge**: its checks have passed and it merges cleanly.
  - **Checks running**: at least one check is queued or in progress, with no conflict and no failure. Slate with a
    dashed edge and a still clock icon; no count, no orange. After 5 minutes without a new reading it adds a quiet
    "· read N min ago".
  A pull request with no checks, or whose state GitHub has not worked out yet, shows no status. A draft shows none
  either. When several are true the order is: needs an update, failing, running, ready.
- **Where it shows.** On a new "pull request line" under the title of the thread row in the Threads panel: the
  badge first, the chip right after it, with the Thread link staying alone at the top right. On Board, the
  teammate's "Doing now" entry (a card on a phone) gains the same line under the thread's title. Board has no pull
  request badge today, so it gains the badge together with the chip. Always the same words and the same look in
  both places.
- **A quiet look, information only.** The chip is plain information: it opens nothing, cannot be tapped or
  focused and has no hover text, because the badge beside it already opens the pull request. Each status has its own
  icon and its own words, in a calm tint (slate, sand, soft green); none uses the orange of something waiting on
  the owner, and colour is never the only clue. It reads well in light and dark.
- **It does not move the page.** A chip appearing, changing or going away swaps in place, with no animation, and
  the row's height and the other rows do not move. A screen reader reads the pull request line as one phrase
  ("PR 243, Ready to merge"), and a change is not announced.
- **It clears by itself.** When the next reading shows something else, the status changes or goes away. A merged or
  closed pull request has no status and moves to the Archive as it does today.
- **It never nags.** None of the four adds to Needs you, lights the lantern, makes a sound or changes the tab
  count. Conflicts and failing checks are the agent's to fix, so they never ask anything of the owner. "Ready to
  merge" is a result she can act on: it adds no new item, and where the pull request is already on her list as
  something to look at, that line reads "Ready to merge" and the chip is not repeated on that row. "Checks running" on such a row keeps
  the line "Look at this pull request" and adds the chip.
- **It fails closed.** If the office cannot read GitHub, or its last reading is old, every status goes away at once;
  none is dimmed or kept as "last known". It never claims "Ready to merge" without having read the checks. A row
  without a chip never means the checks are fine, so when checks cannot be read the Control tower says what is
  missing.
- **Read-only, as before.** The office does not fix conflicts, re-run checks, comment or merge, and does not message
  the agent.

## Out of scope

- Fixing conflicts, re-running checks, updating a branch, merging, commenting or labelling: the office only reads.
- Telling the agent to fix its pull request (starting or steering threads stays with the coordinator).
- Review state, check names, check logs or reasons for a failure. Only the three words above are shown.
- Statuses for draft pull requests, and for repositories the owner has not listed. A draft looks as it does today,
  with no "draft" word; a draft marker would be a different change.
- Making the chip tappable (for example to open the checks page): the badge already opens the pull request.
- Any sound, notification or Needs-you item for these statuses.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: a pull request's row and card carry a quiet status.
- `work-pipeline`: the pull request reading also keeps whether it merges cleanly and how its checks are doing.

## Impact

- The pull request reader asks GitHub for a little more about each open pull request (read-only), and the
  Control tower's GitHub card can say when the token cannot read checks.
- One new small element on rows and Board cards, now drawn (task 2.1), and a new pull request line on both. Board
  gains the pull request badge as well as the chip.
- It builds on `read-pr-state-for-phases` (the pull request reader, PR 344).
- No tokens: this uses no model.

## Sign-off points

1. **One more read permission for the GitHub token.** Seeing merge conflicts needs nothing new: the token's
   existing "Pull requests: Read-only" is enough. Seeing the checks needs **Checks: Read-only**, and **Commit
   statuses: Read-only** too for repositories whose checks report as statuses; both are read-only and only you can
   add them. Recommended: add both. Without them the office still shows "Needs an update from main", and never
   shows "Checks failing" or "Ready to merge".
2. **"Ready to merge" on her list.** Recommended: it adds no new count or alert; where the pull request is already
   something to look at, the line says "Ready to merge".
3. **The new element.** The status chip on rows and Board cards, the pull request line that carries it, and a short
   dashed slate note on the Control tower's "Pull requests on GitHub" card when checks cannot be read, are drawn by
   the UX designer and approved by you before any screen is built. Four small choices were confirmed as
   recommended: the chip sits on the pull request line under the title; "Ready to merge" is not repeated on a
   row whose own line already says it; the tints are slate, sand and soft green with an icon each; the chip is not
   tappable.
