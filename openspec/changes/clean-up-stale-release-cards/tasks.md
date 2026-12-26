# Tasks

## 1. The rules, pure and tested (test first)

- [x] 1.1 Failing table tests for `ReleaseCardTidy` with a fixed clock: replace on open, publishing entry spared,
      supersede on publish, older stopped closes, newer stopped stays, uncomparable stays, expiry at three days,
      ready never expires, touch restarts the count
- [x] 1.2 Write `ReleaseCardTidy`; tests pass

## 2. History says why (test first)

- [x] 2.1 Failing tests: one History row per closing with `replaced`, `superseded` or `expired`, the version it points
      to, and the old stop reason kept; an older database gains the new column
- [x] 2.2 Add the column and the words to the history writer; tests pass

## 3. The desk applies it (test first)

- [x] 3.1 Failing tests at the four moments: new entry opens, publish recorded (card and seen from GitHub), view built,
      office start; a throwing GitHub port is never called
- [x] 3.2 Wire the desk; add `touchedAt` set on open, Check again, edit and resend; tests pass

## 4. Resend reuses the card (test first)

- [x] 4.1 Failing tests: same version asked twice gives one card; stopped card re-reads checks; different version
      replaces; no version refreshes
- [x] 4.2 Change the ask path; tests pass

## 5. Relay words (test first)

- [x] 5.1 Failing tests: asker reads `replaced`, `superseded` with the public link, `expired`; nothing private is sent
- [x] 5.2 Add `superseded` to the status words; tests pass

## 6. What the owner sees (UX designer first, then test first)

- [ ] 6.1 UX designer draws the four History lines (quiet look, words as well as colour) and the closed-card view
- [ ] 6.2 Failing web tests for the four lines, no Release on a closed card, no sound, nothing in Needs you
- [ ] 6.3 Build to the approved drawing; design check on desktop and phone, light and dark

## 7. Before the owner sees it

- [ ] 7.1 Reviewer thread on the build PR; QA tester on main before the next release
