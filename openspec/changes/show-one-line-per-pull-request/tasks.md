# Tasks

## 1. Remembering and reading (test first)

- [x] 1.1 Failing tests, then code: a thread keeps up to 5 reported pull requests, deduplicated, newest kept; the old single address migrates
- [x] 1.2 Failing tests, then code: pull requests on the thread's own branch (one repository, shared names excluded) join the list for display and Archive only
- [x] 1.3 Failing tests, then code: the per-pass reading cap is shared across threads, newest open first; no fresh reading means no status
- [x] 1.4 Failing tests, then code: a row settles only when every known pull request has ended

## 2. Lines and her list

- [x] 2.1 Failing tests, then code: `pullRequestLines` (open newest first, ended counted, repository flag) and `capLines` (3 lines, tail counts)
- [x] 2.2 Failing tests, then code: stage track follows the newest open pull request's step and never moves back
- [x] 2.3 Failing tests, then code: two open pull requests are one ask, counted once; "Look at these N pull requests"; Show me opens the newest; "Ready to merge" only when every open line is ready

## 3. Screens (from the approved section 23 drawing)

- [x] 3.1 Failing tests, then screens: one line per open pull request on Threads rows and Board, own chip each, unchanged for one
- [x] 3.2 Failing tests, then screens: folded ended line and tail line as named buttons that open in place; row stays in view
- [x] 3.3 Failing tests: panel height unchanged, rows scroll whole, one Thread link, badges open their own pull request, repository name only across repositories, targets at least 24 px, no animation
- [x] 3.4 Design check screenshots (light, dark, desktop, phone, 280 px column) match section 23

## 4. Docs and check

- [x] 4.1 Tests for one, two and three open; open plus merged; four open at the cap; two repositories; unknown state; merged spec with open build; ask counted once
- [x] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
- [ ] 4.3 When archived, the "newest open pull request" requirement of `finish-cleanup-gaps` is superseded by this change
