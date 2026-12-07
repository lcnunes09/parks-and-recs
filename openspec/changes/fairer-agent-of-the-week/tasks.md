# Tasks

## 1. The contest (core, pure)

- [ ] 1.1 Failing tests for every `agent-of-the-week` scenario: tools beat quick replies; the 30-minute turn cap; tokens unknown; tie to earliest last reply; one teammate over three quarters; fewer than two teammates with five working turns; close week; extras, shifts and Codex excluded
- [ ] 1.2 Add `weekContest` (measures, shares, gate, rows) beside `star.ts`; make the tests pass; remove `starOfWeek` once nothing uses it
- [ ] 1.3 Failing test, then code: `WorkTally.weekTotals(monday)` for a past week, replayed from notes (same result after a restart)

## 2. Wire into the clock

- [ ] 2.1 Failing server tests: Monday with a winner stores it and writes a thank-you; Monday with no contest stores nobody, writes the one-line notice, makes no model call and charges nothing; a restart does not pick again
- [ ] 2.2 `FunClock.#pickStar` uses `weekContest`; keep the contest rows for the page
- [ ] 2.3 Extend `speechPrompt` with hours, working turns and days; failing prompt test first (counts only, no mention of pull requests or quality)

## 3. Show it

- [ ] 3.1 Failing page test: last week's contest table on the Tokens tab, with the ★ or the reason; same table from the same notes
- [ ] 3.2 Star card and thank-you show the real facts

## 4. Docs and check

- [ ] 4.1 Update the Agent of the Week lines in `docs/install.md` and `docs/work-tokens.md`
- [ ] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 4.3 Design check: screenshot of the Tokens tab with the contest, compared with the approved prototype
