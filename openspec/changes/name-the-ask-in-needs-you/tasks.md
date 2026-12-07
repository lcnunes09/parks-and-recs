# Tasks

Test first in every task: write the failing test, make it pass, then tidy.

## 1. Prototype first

- [ ] 1.1 UX designer redraws the Needs you and For you entries in the approved prototype (title, kind chip with icon, action line, button; all six kinds; phone width). Owner approves before any screen work.

## 2. Core: say what the ask is

- [ ] 2.1 Engine records the reason a session is blocked (`permission`, `question`, `attention`) where it already decides `blocked`. Verify: engine tests per scenario.
- [ ] 2.2 `describeAsk` returns thread, kind, line, target and rank for every row of the knowledge table; a missing name gives project, teammate and place; unknown fact gives the plain "Needs you". Verify: table-driven unit tests, including "never says merge" and "no invented title".
- [ ] 2.3 Target builder accepts only the existing thread and pull request address builders; anything else becomes a place. Verify: unit tests with hostile ids.

## 3. Order

- [ ] 3.1 `needsYouQueue` sorts by rank then longest waiting; count unchanged. Verify: unit tests for each ordering scenario.
- [ ] 3.2 The N key and the tab count read the same queue. Verify: existing alert tests plus one for order.

## 4. Screens

- [ ] 4.1 Needs you rows show title, kind chip, action line, button; Approve/Deny kept when answering from the office is on. Verify: component tests and design-shots against the prototype.
- [ ] 4.2 For you rows use the same shape and sort after Needs you. Verify: component tests.
- [ ] 4.3 Browser test: three waiting sessions of different kinds appear in blocking order with the right labels and links.

## 5. Check and archive

- [ ] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate` pass; owner checks the entries in her office.
- [ ] 5.2 Release keeper archives the change.
