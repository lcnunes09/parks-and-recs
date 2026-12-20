# Design: stop showing approvals that are no longer needed

## Context: why items show as waiting when nothing is (root cause)

All from reading the code on `main` (2026-12-19). We could not read the owner's other repositories from this
session, so we did not check the individual pull requests in the screenshot; the causes below explain them, and
task 4.2 has her confirm in her office.

1. **Finished steps wait for a tap that cannot happen.** `viewOf` in `packages/core/src/work/features.ts` marks a
   step as waiting (`waiting`) when it is finished and has no stored owner tap (`approved`). The only way to store a
   tap is the Approve button, and `canApprove` is false for a step with a pull request. The rule "a merged pull
   request approves its step" belongs to `read-pr-state-for-phases`, whose tasks are all unchecked, so nothing reads
   pull request state today. `featureRow` in `apps/web/src/office-model/thread-panel.ts` then turns every
   `waiting` into state `needs` ("Waiting for your approval"), and `needsYouQueue` counts it.
2. **A blocked session never times out.** `seatEnd` in `derive-agent-states.ts` returns infinity for `blocked`,
   `QUIET_PERIODS_MS` has no entry for it, and the current agent-state spec says waiting "never times out". An
   ask whose answer was given elsewhere, or whose thread ended without a closing note (the same lost-last-note
   problem as `cloud-status-in-real-time`), stays blocked forever. `waitingWords` then makes it "Allow this
   action" or "Asked you a question".
3. **No shared definition of "open".** `needsYouQueue` sums asks, model asks, feature asks and role-less threads
   with no check of age or pull request state.

## Decisions

1. **One function decides if an item is open.** `openItems(rows, features, lone, prFacts, now)` in core
   returns `{ open, archived }`. Every consumer (panel, `needsYouQueue`, tab title, lantern, N key) reads it, so they
   cannot drift. This also replaces the separate counting added for role-less threads.
2. **Settled** = pull request fact is merged or closed; or the session state is done / ended; or a newer event
   exists after the ask began. Pull request facts come from the `PullRequestSource` port in
   `read-pr-state-for-phases`. If that change is not built yet, build only its minimum (the port, the fake, the
   merged-approves rule) here and mark its tasks 1.2 and 1.4 done there, not twice.
3. **Archived** = settled, or `now - lastEventAt >= 4h` for a blocked session or a finished-but-unapproved step. The 4 hours is a
   constant next to `QUIET_PERIODS_MS`, tuned in one place. The session is not changed: only the view archives it,
   so any later note restores it with no extra code (a thread can restart after its pull request merged).
4. **Nothing is stored.** Archiving is computed from the facts each time, so there is no clear table, no sync and
   nothing to get out of step across her computers.
5. **Fail closed.** The office never answers, approves or dismisses a live ask by itself, and archived asks are shown,
   not dropped. Allow and Not now stay on live asks only, because the local gate behind an archived permission ask has
   already fallen back to the normal Claude Code prompt.

## Trade-offs

- A fixed 4 hours is simple and visible; a smarter guess (watching the owner's other activity) would be wrong more
  often and hard to explain. The owner can change the number.
- Archiving a leftover ask could hide a truly forgotten one. That is why the Archive page shows ages and why the column keeps a link with a count, and a
  thread that speaks again returns home.

## Following SOLID

One pure function owns "is it open" (single responsibility); the pull request reader stays behind its port, so core
never imports GitHub (dependency inversion); the archive rule is one small function with no storage.

## Note on overlap

`cloud-status-in-real-time` also edits "Going quiet" (shorter cloud wait). Whichever merges second restates the
requirement with both edits; the wording above only adds the archive rule.
