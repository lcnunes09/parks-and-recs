# Tasks

## 1. Kind of work (core, pure)

- [x] 1.1 Failing tests: title verbs → kinds (each listed verb, colon, case, unknown first word → nothing); branch beats title
- [x] 1.2 Add `ThreadKind`, `TITLE_VERB_TO_KIND`, `kindOfTitle`; add investigate/research/review/design rows to the teammate table
- [x] 1.3 Engine: record a kind history (branch kind when it changes, title kind only before a branch kind)

## 2. Seating by role and phase (core, pure)

- [x] 2.1 Failing tests for every `agent-state` scenario: investigation never on Iris; research on Sam; fitting busy → extra; unknown → Sam, else extra; hand-over frees the earlier teammate; same-teammate neighbours merge; the same results for different project names, with no branch, and on a generic cloud branch; first kind is not a hand-over; no hand-over when nothing new; any arrival order gives the same seats
- [x] 2.2 Segments in `seatThreads` and `before` in its result; `thread_order` default `[generalist]`; update the older seating tests that assumed "next free teammate"
- [x] 2.2b Failing tests, then code: an extra carries its skill; four extras then a queue; first come first served when a teammate frees; a freed hire slot goes to the first waiter; limit 0 never hires; waiting is recomputed identically in any thread order; `max_extras` read from the team list
- [x] 2.3 Failing test, then code: the thread's card state lists earlier teammates (core and server data only; the screen is 4.1)

## 3. Pipeline

- [x] 3.1 Failing tests for every `work-pipeline` scenario: one feature across Iris and Leo; a hand-over leaves the approval waiting; an investigation makes no feature
- [x] 3.2 Feature sightings use the teammate of the segment the note belongs to

## 4. Screens and docs

- [ ] 4.1 Owner approves the card line, the "Builder, extra" label and the waiting list (Board) on the prototype; then send the waiting list to the window on the prototype ("Now with Leo · earlier: Iris"); then build it with a design check
- [x] 4.2 `docs/`: how titles and branches seat a thread, and what the coordinator does when it starts a thread
- [x] 4.3 Update the roster comment on `thread_order` (closing PR #239 is the owner's call once the spec is approved)

## 5. Check

- [x] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
