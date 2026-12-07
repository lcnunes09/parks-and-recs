# Tasks

## 1. Seating rules (core, pure)

- [x] 1.1 Failing tests for every `agent-state` scenario in this change: four threads → four teammates; stable across turns; release on end and after 30 minutes; kind match; busy match falls to fixed order; first unknown → Sam; eighth thread brings extra Nova who leaves when it ends; no extra while a teammate is free; same name and look from the same notes; no fun wallet for extras; same result for the same notes in any arrival order
- [x] 1.2 Add `thread-seating.ts` (`KIND_TO_TEAMMATE`, `seatThreads`) and `thread_order` to the roster parser; make the tests pass (built: the seating is worked out from every session's start and end, so it is the same on every computer without remembering anything)
- [x] 1.3 Failing test, then code: a thread moves once when its kind becomes known and it is still on its first teammate

## 2. Wire into the office

- [x] 2.1 Failing server test: notes from three sessions show as three agents in Team, each card with its thread title
- [x] 2.2 Apply seating before the engine for main-session notes; leave helpers, Codex and shifts untouched
- [x] 2.3 Failing test, then code: a roster helper's hand-off shows on the seated teammate

## 3. Kind of work in the reporter

- [x] 3.1 Add optional `workKind` (named `workKind`, not `kind`: the relay already treats a note with `kind` as a life note) to the event schema with the fixed list; failing schema tests first
- [x] 3.2 Failing reporter tests (fix branch → "fix"; `claude/...` → nothing; no git → nothing; time limit respected), then read the branch and send the kind

## 4. Global setup

- [x] 4.1 Setup command: ask, then link team helpers into the user's agents folder; disconnect removes only its own links (tests with a temp home folder)
- [x] 4.2 Build script for the single-file reporter and its hash (`npm run office:publish-reporter` builds, puts it on her relay and prints the line); relay keeps it under its checksum and serves it on a keyed route (relay tests). Adding it to the release workflow waits for her sign-off on the download
- [x] 4.3 Cloud setup line: download, check hash, install user-level hooks and helpers, exit 0 on any failure (script test with a fake relay)
- [x] 4.4 Update `docs/cloud-crew.md` and `docs/install.md`: one line for Default covers every project; what is not possible

## 5. Check

- [x] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [x] 5.2 Design check: screenshot with four cloud threads on four teammates, compared with the approved prototype
