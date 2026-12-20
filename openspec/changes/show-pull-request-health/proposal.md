# Proposal: Show on a pull request's row when it needs an update, fails its checks or is ready to merge

## Why

A thread row that has a pull request (for example "PR 361", "Working · Running a command") only says what the
agent is doing. It does not say how the pull request itself is doing. A pull request can have fallen behind the main
line of work and show merge conflicts, or can be failing its automatic checks, and the owner finds out only when she
opens GitHub. The opposite is also hidden: when a pull request is finished, green and clean, nothing says it is safe
to merge. The office already reads each pull request's state, read-only, to move finished work along. It can read
this one more piece of the picture and say it quietly on the row.

## What Changes

- **One quiet status next to the pull request's badge**, shown only for an open pull request that is not a draft:
  - **Needs an update from main**: the pull request has merge conflicts with the main line of work.
  - **Checks failing**: one or more of its automatic checks has failed.
  - **Ready to merge**: its checks have passed and it merges cleanly.
  A pull request whose checks are still running, or whose state GitHub has not worked out yet, shows no status. A
  draft shows none either.
- **Where it shows.** On the thread row in the Threads panel and on the pull request's card on Board, always the
  same words in both.
- **It clears by itself.** When the next reading shows something else, the status changes or goes away. A merged or
  closed pull request has no status and moves to the Archive as it does today.
- **It never nags.** None of the three adds to Needs you, lights the lantern, makes a sound or changes the tab
  count. Conflicts and failing checks are the agent's to fix, so they never ask anything of the owner. "Ready to
  merge" is a result she can act on: it adds no new item, and where the pull request is already on her list as
  something to look at, that line reads "Ready to merge".
- **It fails closed.** If the office cannot read GitHub, or its last reading is old, no status shows. It never claims
  "Ready to merge" without having read the checks.
- **Read-only, as before.** The office does not fix conflicts, re-run checks, comment or merge, and does not message
  the agent.

## Out of scope

- Fixing conflicts, re-running checks, updating a branch, merging, commenting or labelling: the office only reads.
- Telling the agent to fix its pull request (starting or steering threads stays with the coordinator).
- Review state, check names, check logs or reasons for a failure. Only the three words above are shown.
- Statuses for draft pull requests, and for repositories the owner has not listed.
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
- One new small element on rows and Board cards, which needs a drawing first (task 2.1).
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
3. **The new element.** The status chip on rows and Board cards, and a short note on the Control tower's GitHub card
   when checks cannot be read, are drawn by the UX designer and approved by you before any screen is built.
