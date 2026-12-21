# Tasks

## 1. The five habits reach every project

- [x] 1.1 Failing test: the standing rules end with the five habits in the spec's exact words. Then add them. Verify: "A session reads the habits"
- [x] 1.2 Failing test: the setup's list above the question shows the same lines. Verify: "The setup shows the habits before asking"
- [x] 1.3 Widen the existing equality test so the block, the Connections card text, the cloud guide and the guide's copy-this block all hold the new lines. Verify: "The cloud paste text carries the habits", "The copy block matches"
- [x] 1.4 Failing test that fails when the list holds more than 18 lines in total (13 today plus the five habits; guards decision 3). Verify: the test is red at 19 lines and green at 18
- [x] 1.5 Raise `GUIDE_VERSION` in `packages/core/src/guide/version.ts` by one and add a change-list entry naming the five habits (the guide's version test fails otherwise). Update the guide's Changelog and copy-this block to match. Verify: "A project is behind", "The copy block matches"

## 2. Updating refreshes in place

- [x] 2.1 Failing tests with a temporary home for the four states: missing, out of date, current, damaged. Verify: "No block", "Already current", "A damaged block"
- [x] 2.2 Out-of-date state is refreshed in place with one block, other lines intact, a backup kept, and the one-line note with the number of added lines. Verify: "An older block"
- [x] 2.3 Confirm the update's repair step uses the same refresh and never adds a block or touches a disconnected computer. Verify: "Disconnected computers"
- [x] 2.4 End-to-end test, one only: an update against a temporary home with an out-of-date block refreshes it, and a second run changes nothing. Verify: the test passes

## 3. This project follows and explains

- [x] 3.1 Add the explanation page: each habit in the same words (a test compares them with the list), one plain sentence of why, what is not promised, how the owner checks it, the 18-line cap, and the sources. Verify: "Reading the explanation"
- [x] 3.2 Add one line to the checked-in CLAUDE.md that tells sessions to follow the habits and names the page. Verify: a test finds the line and the page
- [x] 3.3 Update the install guide and the cloud guide where they list the standing rules. Verify: both match the list

## 4. Owner check

- [ ] 4.1 After a week with the habits on, compare work tokens per finished task in the Tokens tab with the week before, and record the result in the explanation page without promising it will repeat

## Workflow follow-up

- Archive the change after 4.1.
