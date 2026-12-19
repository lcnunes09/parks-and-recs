# Tasks

## 1. Settled items (core, pure)

- [ ] 1.1 Failing tests: a merged or closed pull request, a resolved or ended thread and a newer note each settle an ask; no pull request facts means no claim either way
- [ ] 1.2 Add the "settled" rule next to the work rows (reuse the merged-approves-step rule of `read-pr-state-for-phases`; do not build it twice)

## 2. Old asks

- [ ] 2.1 Failing tests: an ask with 4 hours of no news is old; any new note brings it back; the time comes from the injected clock
- [ ] 2.2 One list of "open items" that the panel, header count, tab number, lantern and N key all read

## 3. Clearing

- [ ] 3.1 Failing tests: clear one, clear all, kept across restarts, new ask after clearing shows normally
- [ ] 3.2 Store the clears with the other office settings, sent to every window

## 4. Screens

- [ ] 4.1 Old group, "Clear old", Dismiss, count of hidden items; prototype first from the UX designer, then screens that match it
- [ ] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`; her check in her own office
