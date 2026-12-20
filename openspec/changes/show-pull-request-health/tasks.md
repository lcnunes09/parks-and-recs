# Tasks

## 1. Reading (core and server, test first)

- [x] 1.1 Failing tests, then code: a pure `pullRequestHealth` from a reading (draft, conflicts, failing, running, passing and clean, not known yet, checks not readable) to one of the three statuses or none, in the order conflicts, failing, ready
- [x] 1.2 Failing tests with a fake GitHub: only `GET`; detail, check runs and commit statuses read only for open non-draft pull requests of listed repositories; only pass, fail or running kept; names and logs never kept; draft, merged and closed read nothing extra
- [x] 1.3 The reader: per-pull-request detail reads at a slower pace, a cap per reading, rate-limit headers honoured, "checks cannot be read" noted when the token is refused for checks only
- [x] 1.4 Failing tests: no status from old or missing readings, no "Ready to merge" without checks read, statuses clear on the next reading, merged or closed shows none

## 2. Screens

- [x] 2.1 UX designer draws the status chip on a thread row (Threads panel) and on a Board card, all three statuses, the "Ready to merge" line on her list, and the Control tower note for unreadable checks, light and dark, desktop and phone, before any screen code (drawn as section 17 of the Team Area Threads page; spec brought in line with it)
- [x] 2.1a Before the screens start, the builder checks the built Board: it has no pull request badge or card today, so the pull request line under the thread's title in "Doing now" (a card on a phone) is new there
- [x] 2.2 Failing tests, then screens from the approved drawing: the pull request line under the title with the chip after the badge and the Thread link alone at the top right; same words and look on row and Board; the chip is not focusable and has no hover text; no animation and no change of row height when it changes; the line wraps on a narrow screen without cutting the chip's words; one phrase for a screen reader, with no announcement of a change; no change to the header count, lantern, sound or tab count for any status
- [x] 2.2a Failing tests: the chip is left out of a row whose own line already reads "Ready to merge" and is kept there for conflicts and failing checks; no chip on an archived row, a draft, or any row when the reading is old
- [x] 2.2b Failing tests: when checks cannot be read, rows show only "Needs an update from main", and the Control tower's "Pull requests on GitHub" card shows one dashed slate note naming the repositories and the way to allow it
- [x] 2.3 A test that none of the three statuses ever creates an ask, lantern, sound or tab count

## 3. Docs and check

- [x] 3.1 `docs/github-read-token.md`: the optional Checks and Commit statuses read-only permissions, and what shows without them
- [ ] 3.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
- [ ] 3.3 Her check in her own office with a real pull request that has conflicts, then one that is green

## 4. Checks running (section 22 of the Team Area Threads drawing)

- [ ] 4.1 Failing tests, then code: `pullRequestHealth` returns "running" after conflicts and failing and before ready; no count; zero checks, a draft, unreadable checks and not-yet-registered checks give none
- [ ] 4.2 Failing tests, then code: the reader keeps only whether any check is queued, in progress or pending, plus the time of the reading
- [ ] 4.3 Failing tests, then screens from the drawing: dashed slate chip with a still clock icon on Threads rows and Board "Doing now"; badge on its own line directly below the title with the chip right after it and the Thread link alone at the top right; one phrase for a screen reader; no animation, row height still
- [ ] 4.4 Failing tests: "· read N min ago" only past 5 minutes; no chip once the reading counts as old
- [ ] 4.5 Failing tests: running never adds an ask, lantern, sound, Chat line or tab count; on her list the line stays "Look at this pull request" and the chip shows; the Control tower note names "Checks running"
- [ ] 4.6 Update `docs/github-read-token.md` and run `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
