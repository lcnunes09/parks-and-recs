# Tasks

## 1. Drawing first

- [x] 1.1 UX designer: draw "Ready to merge" on a working row with its doing text, the six "Checks not read" reasons (including draft) and the model warning with its help line, light and dark, desktop and phone, as a new section of the Team Area Threads page (drawn as section 31, approved)

## 2. Reasons (core, test first)

- [ ] 2.1 Failing tests, then code: the closed set has six reasons; `unreadLookup` gives "not-reading" with no usable reading, "not-yet" for a missing record, "draft" for a draft
- [ ] 2.2 Failing tests: no reason carries text from GitHub; a pull request with a status has no reason; a merged or closed one has none

- [ ] 2.3 Failing tests: six reasons give six sentences; a draft shows its line and is not counted in "N not read"

## 3. Rows (web, test first)

- [ ] 3.1 Failing tests, then code: `readyToMerge` for every row whose open pull requests are all ready, keeping `doing`; rows with an ask or approval keep their line; counts unchanged
- [ ] 3.1b Failing tests: the ready words on a working row keep the activity after " · "; the row's frame and place do not change; several ready lines show the words once with no repeated chip
- [ ] 3.2 Failing tests: the Review, QA and Release steps show the feature's newest open pull request even when their own thread names none
- [ ] 3.3 Failing tests, then code: "Checks not read" shows with the new reasons on rows and Board cards; never counted or loud; the reason opens on hover, focus and tap and closes on Escape; with no reading at all each badge carries reason 5 once

## 4. Model warning (web, test first)

- [ ] 4.1 Failing tests, then code: `whereToChange(runs)` and the muted line on each warning; no button; Dismiss hides all; four runs give four help lines; the line sits under "Using ..." and wraps

## 5. Guide text

- [ ] 5.1 Docs: the guide and `team/agents/reviewer.md` ask the Reviewer to name its pull request in its notes; the rules block and guide version are unchanged (test proves it)

## 6. Archive

- [ ] 6.1 Release keeper: archive the earlier unarchived changes first, then this one, editing the replaced scenario
