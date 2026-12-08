# Tasks

## 1. Facts (core, pure)

- [ ] 1.1 Failing tests: `retroFacts` per spec scenarios (normal week, quiet teammate sits out, extras/shifts/Codex excluded, non-repo project, waiting capped at 24 h, same result after replay)
- [ ] 1.2 Add `retroFacts`; make the tests pass; refactor shared week/turn helpers with `weekContest`

## 2. Guards (core, pure)

- [ ] 2.1 Failing tests: `checkClaims` drops invented numbers and quality words; keeps grounded notes
- [ ] 2.2 Failing tests: `validateSuggestion` drops front-matter edits, power-widening words, `before` not found exactly once, `after` too long, unparseable file
- [ ] 2.3 Implement both guards

## 3. The writer and the budget

- [ ] 3.1 Failing tests with a fake model and ledger: ceiling respected, only the pool charged, no wallet/bonus/other-day use, no-room and unknown-pool skip, failure and timeout charge nothing and do not retry, bad JSON drops that teammate only
- [ ] 3.2 Failing test: the request body contains only names, counts and the teammate's own instruction text
- [ ] 3.3 Implement `RetroWriter` with injected model client and budget

## 4. Schedule and storage

- [ ] 4.1 Failing server tests: Sunday 17:00 runs once; late start the same week runs; restart does not repeat; Tuesday start shows a "late" plain summary with no call; runs before the 18:00 thoughts
- [ ] 4.2 Add the two tables and `RetroClock`; wire into the fun clock before the Monday star

## 5. Suggestions in Needs you

- [ ] 5.1 Failing tests: appears with before/after and reason; ignored expires after 14 days; declined muted for four weeks; one per teammate per week; dropped suggestion gets a chat line and no Needs-you item
- [ ] 5.2 Failing tests: approval stores the decision and never writes the file; adopting (file hash changes and contains the new text) marks it adopted
- [ ] 5.3 Implement; add the harness card line (failing page test first)

## 6. Show it

- [ ] 6.1 Prototype screens by the UX designer (Sunday gathering, chat notes, Needs-you suggestion, Retrospective section, card line); owner approves them
- [ ] 6.2 Failing page tests, then the screens, matching the approved prototype

## 7. Docs and check

- [ ] 7.1 Document the weekly retrospective, its ceiling and how to adopt a suggestion
- [ ] 7.2 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 7.3 Design check: screenshots against the approved prototype
