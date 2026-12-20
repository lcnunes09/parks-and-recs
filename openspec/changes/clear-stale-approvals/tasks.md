# Tasks

## 1. Settled items (core, pure)

- [x] 1.1 Failing tests: a merged or closed pull request, a resolved or ended thread and a newer note each settle an ask; no pull request facts means no claim either way
- [x] 1.2 Add the "settled" rule next to the work rows (reuse the merged-approves-step rule of `read-pr-state-for-phases`; do not build it twice)

## 2. Archive rules

- [x] 2.1 Failing tests: an ask with 4 hours of no news is archived; a note or new ask brings the thread home at once; the time comes from the injected clock
- [x] 2.2 One list of "open items" that the panel, header count, tab number, lantern and N key all read

## 3. Screens

- [x] 3.1 Archive menu with count and ages (built as a menu in the column; replaced by 3.3 to 3.6 after the drawing of the Archive as its own page, sections 12 and 14 of the Team Area Threads drawing)
- [ ] 3.3 Archive page: a tab beside Board with title, hint, Today/Yesterday/Earlier groups, project and reason filters (start on All, not remembered), newest 20 and "Show N more", empty and no-match states; links only
- [ ] 3.4 Failing tests first: grouping by day, both filters, the 20 cap, empty and no-match words, no buttons, no number or colour on the tab, an archived thread that speaks again leaves the page with the filters unchanged
- [ ] 3.5 Column: replace the Archive menu with one quiet link ("Archive" and count) as the last line inside the scrolling Threads area; no height floor, nothing drawn when empty; remove the menu and its styles
- [ ] 3.6 Design check screenshots of the page: light and dark, desktop and phone (the phone tab strip gets one more tab)
- [ ] 3.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`; her check in her own office
