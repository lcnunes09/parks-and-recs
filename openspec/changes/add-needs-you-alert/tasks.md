# Tasks

Test first in every task: write the failing test, make it pass, then tidy.

## 1. One order of who waits

- [x] 1.1 `needsYouQueue` returns waiting agents longest first and the same count Needs you shows (model questions and alerts included); the tray uses it. Verify: unit tests + existing tray tests pass.

## 2. The switches, kept by the office

- [x] 2.1 `SqliteAlertSettings` saves and reads the four switches, defaults all on, ignores a broken row. Verify: unit tests.
- [x] 2.2 Live socket: a window gets the switches when it connects; a valid `alerts` message saves them and every window receives them; anything else is ignored. Verify: `live.test.ts` cases.
- [x] 2.3 Web store keeps `alerts`, sends changes and applies the office's echo. Verify: `office-store.test.ts`.
- [x] 2.4 Your card shows "Needs you alerts" with four labelled switches that send the change. Verify: `you-card.test.tsx`.

## 3. The tab count

- [x] 3.1 `tabTitle` and `badgedIcon` (numbers, "9+", 0 restores). Verify: unit tests.
- [x] 3.2 The page sets title and icon from the queue count, and restores them when the count is 0 or the switch is off. Verify: `App.test.tsx`.

## 4. The jump key

- [x] 4.1 `nextToShow` walks the queue and wraps. Verify: unit tests.
- [x] 4.2 N opens the next card; ignored in text boxes, with Ctrl/Alt/Command, when nobody waits or the switch is off; the hint mentions N. Verify: `App.test.tsx` / panels tests.

## 5. The lantern

- [x] 5.1 `breath` glows between 0.75 and 1 and is 1 with reduced motion. Verify: `poses.test.ts`.
- [x] 5.2 The waiting desk draws the lantern when the switch is on, no other desk does. Verify: scene test for the beacon flag + browser smoke test.

## 6. Pixel comes to tell you

- [x] 6.1 `stepPets` sends Pixel to sit beside the longest waiting desk, moves on to the next, returns to napping, never Mochi, beats following, stays put when off. Verify: `pets.test.ts` with a seeded random.
- [x] 6.2 The sitting spot is clear of every chair and the door for every seat. Verify: unit test.
- [x] 6.3 The day knows when each wait began and takes the Pixel switch as a timed input; office life passes both in. Verify: `day-run` and `office-life.test.ts`.
- [x] 6.4 Pixel is drawn sitting by the desk, lying asleep with reduced motion. Verify: browser test.

## 7. Design check and docs

- [x] 7.1 Design screenshots: lantern + Pixel at a waiting desk, the tab with a count, the switches on your card; compared with prototype v6 in the PR. Verify: CI design-shots artifact.
- [x] 7.2 `docs/design/README.md` describes the alert. Verify: PR diff.
- [ ] 7.3 Owner check: an agent waits, she sees the lantern, Pixel, the tab count and N, and turns one part off.

## Workflow follow-up

- Archive the change after the build merges and 7.3 is done.
