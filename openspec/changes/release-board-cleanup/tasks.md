# Tasks

## 1. The settled rule (core, test first)

- [x] 1.1 Failing tests, then code: `isSettled` for in the record, equal to the latest, older, newer, not comparable and other project
- [x] 1.2 Failing tests: a project with no publish is never settled, and a record that cannot be read settles nothing

## 2. Server lists

- [x] 2.1 Failing tests, then code: Latest release per project (version, time, link, install line for each computer)
- [x] 2.2 Failing tests, then code: Held only newer versions; a publish removes a settled held entry silently
- [x] 2.3 Failing tests, then code: History without the latest, three before it, `olderCount`, and the full list on request
- [x] 2.4 Failing tests, then code: a request for a settled version closes at pickup and on change, tells the asker "already published", counts as refused today; expiry and the cap of twenty stay

## 3. Board (web, test first)

- [x] 3.1 Already drawn as section 26 of the Team Area Threads page; the Builder checks the built board against `docs/design/release-board-cleanup/` and brings a design check (screenshots, light and dark, desktop and phone, with 0, 1 and 3 held)
- [x] 3.2 Failing tests, then code: Now always shows; empty sections have no heading
- [x] 3.3 Failing tests, then code: Latest release block per project with word and icon install lines
- [x] 3.4 Failing tests, then code: "Unknown thread asked for a release" with the exact words, **Look at the card** and **Dismiss**; no "recognised" or "opens by itself"
- [x] 3.5 Failing tests, then code: **Show older (N)** is a button with a text name, keyboard and screen reader reachable

## 4. Release card

- [x] 4.1 Failing tests, then code: a settled version removes the buttons, reads "Already published" with the time and **Open release**, closes after ten seconds, never joins Needs you, no sound or Chat line
- [x] 4.2 Failing tests: a newer version's card stays; an unreadable state leaves the card alone; two windows close it once
- [x] 4.3 Failing test: the release door still refuses a version that exists

## 5. Check

- [x] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
- [ ] 5.2 Her check in her own office after the next release and `parks-update`: the latest release shows once, the stale held and request entries are gone
