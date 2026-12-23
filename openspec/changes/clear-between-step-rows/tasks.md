# Tasks

## 1. Learn before building

- [ ] 1.1 Confirm which "first seen" time a row between steps carries when it has no news of its own; note it in
      `design.md`

## 2. Own news only (test first)

- [ ] 2.1 Failing test: a row between steps with no PR, other thread of the same teammate active, own news 5 h old
      is archived; at 3 h 59 m it stays; own news resets it
- [ ] 2.2 Drop the teammate's news for `line` rows in `candidatesOf`; tests pass

## 3. Unreadable pull request (test first)

- [ ] 3.1 Failing tests: each of `repo-refused`, `checks-refused`, `read-failed` archives at 4 h with
      "No news for 4 hours"; `not-yet` and a read open PR stay at 8 h; unreadable then merged reads "Pull request
      merged"; a PR list mixing read and unreadable keeps the row until all unreadable
- [ ] 3.2 Pass the row's own news time to the candidate only for that case; tests pass

## 4. Coming home

- [ ] 4.1 Failing test: an archived row returns when a Reviewer row starts or its own thread speaks; tests pass

## 5. Finish

- [ ] 5.1 Refactor, run `npm run spec:validate`, full unit tests, browser group for the Threads panel
