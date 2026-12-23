# Proposal: A pull request's status is always shown, or the row says why it is not

## Why

Three small gaps make the office look surer, or quieter, than it is.

1. **A green pull request is easy to miss.** Today the words "Ready to merge" replace a row's status words only when
   the row is already on the owner's list as something to look at. A row that is working, quiet or between steps
   whose pull requests are all green and clean shows only a small chip, or nothing. Later steps (the review, the
   test pass, the release) also lose the pull request when the thread of that step does not name it, so the row can
   show no pull request at all although the work has one open.
2. **A pull request badge can still sit silent.** The "Checks not read" line covers a repository the token cannot
   see, unreadable checks, a failed read and "not read yet". It does not cover the office not reading GitHub at all
   (no token, unreachable, an old reading), a draft pull request, or a pull request with no record yet. In those
   cases the badge shows with no chip and no line, which looks the same as "all fine".
3. **The model warning says what, not where.** It says "Using Sonnet 5.6, not your default Sonnet 5.5" and offers
   Dismiss, but not where the model is changed. That differs for a cloud thread, a local session, a scheduled task
   and the team roster, and the owner has to remember which.

## What changes

- **"Ready to merge" on every row whose open pull requests are all ready.** The words replace the row's status words
  (not only on the owner's list). A working row keeps what the agent is doing after the words. A row that is waiting
  on a question or an approval keeps that, because that is still the thing the owner can act on. "Look at these N
  pull requests" and every count (Needs you, lantern, siren, tab) stay exactly as they are.
- **Later steps keep the feature's pull request.** The Review, QA and Release steps use the feature's newest open
  pull request, taken from any earlier step, so the badge and status do not vanish when a step's own thread does not
  name one. The guide asks the Reviewer to name the pull request it reviews in its notes, so the office does not have to guess.
- **A badge never sits silent.** Two new fixed sentences join the four reasons: "The office is not reading GitHub
  right now." (no token, unreachable, or an old reading) and "Draft: checks are not read." (a draft). A pull request
  with no record counts as "Not read yet". The row shows the same quiet "Checks not read" line as before.
- **The model warning adds one line saying where to change the model**, by where the thread runs: a cloud thread
  ("in the project's settings or the model picker in the thread"), a local session ("with /model in that session"),
  a scheduled task ("in that task's settings") and the team roster ("in the team roster"). Plain help text, not a
  button, no Copy, nothing that pretends to fix it.

## Out of scope

- Reading more pull requests, or changing which token permissions are needed.
- Merging, re-running or messaging anything. The office stays read-only.
- Any change to the rules block of the guide, so no new guide version and nothing to paste again (see sign-off 2).
- Changing the model of a thread from the office.
- New sounds, alerts or Needs you entries for any of this.

## Sign-off points

1. **Working rows say "Ready to merge" too, with what the agent is doing after it.** Recommended. The alternative is
   to say it on the quiet and waiting rows only, which leaves the same gap on rows that are still working.
2. **Guide text only, no new guide version.** The rules block is already at its 18-line limit, so the request to
   name the pull request goes into the guide's text and the Reviewer's own instructions, not the block. The
   alternative is a clause in the existing Reviewer rule, which would raise the guide to version 7 and ask every
   project to paste the block again. Recommended: text only.
3. **A draft shows "Checks not read" with its reason.** Recommended: yes, quiet and grey. The alternative is to keep
   drafts silent, because a draft is expected to have no status.
4. **The model help line is always visible**, one muted line under "Using ..." (not behind a tap). Recommended:
   visible, because the point is to not make the owner look for it.
5. **Fixed words for the four places.** Cloud: "Change it in the project's settings or the model picker in the
   thread." Local: "Change it with /model in that session." Scheduled task: "Change it in that task's settings."
   Roster: "Change it in the team roster."

## The UX designer must redraw first

Yes. Three screens change what the owner reads, so a short drawing (one new section of the Team Area Threads page,
light and dark, desktop and phone) comes before the build: the "Ready to merge" words on a working row with its
"doing" text, the new "Checks not read" reasons including the draft, and the model warning with its extra line.
The drawing also settles how the extra line behaves on a narrow column and a phone.

## Capabilities

### Modified Capabilities

- `office-view`: "Ready to merge" words on every fully ready row, the feature's newest pull request on later steps,
  two new quiet reasons and the draft line
- `work-pipeline`: a missing record counts as "Not read yet"; two new fixed reasons
- `model-rules`: one line saying where to change the model
- `guide-starting-threads`: the guide asks the Reviewer to name the pull request it reviews
