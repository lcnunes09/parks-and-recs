# Tasks

## 1. The role of a thread (core, pure)

- [x] 1.1 Failing tests: each role tag → its teammate; colon and capitals do not matter; no tag, or an unknown word → no role; Quick fix is a builder and quick; a verb such as "Fix" is not a role
- [x] 1.2 Add `ROLE_TAGS` and `roleOfTitle`; the engine records the thread's role from its title
- [ ] 1.3 Failing tests, then code (the owner has approved reading these two lines): the reporter matches the `Role:` and `Feature:` lines of the first message against the closed role list and a topic pattern, sends only those values, and keeps the first role found; the title tag is the second source

## 2. Seating by role (core, pure)

- [x] 2.1 Failing tests for every `agent-state` scenario: a role seats its teammate and no one else; one specialist per thread (a branch change moves nothing); a thread with no role or an unknown word is flagged and not guessed; the same results for different project names, with no branch and on a generic cloud branch; any arrival order gives the same seats
- [x] 2.2 One seat per thread: remove phases, segments and earlier teammates; `thread_order` default `[generalist]`; update the older seating tests that assumed the branch or the "next free teammate" chose the person
- [x] 2.3 Hire, limit and queue across projects: an extra carries its role; four extras then a queue; two projects share one limit; first come first served across projects; a freed hire slot goes to the first waiter; limit 0 never hires; the queue carries each thread's project; recomputed identically in any thread order; `max_extras` read from the team list

## 3. Pipeline

- [x] 3.1 Failing tests for every `work-pipeline` scenario: one feature across Iris and Leo; a reviewer thread on the builder's branch is a review stage; a hand-over leaves the approval waiting; a Builder investigation with no feature branch makes no feature
- [x] 3.2 A thread's stage comes from its role; a thread with no role keeps its branch stage

## 4. Rows and stages (core, then server)

- [x] 4.1 Failing tests, then code: six stages (`design`, `spec`, `build`, `review`, `qa`, `ship`); a row lists only the steps its chain has (a quick fix: build, review, ship); the UX designer's thread is Design and the QA tester's is QA
- [x] 4.2 Failing tests, then code: a thread with no feature is a one-step row; closed threads leave the list while their steps stay; between steps a row says it waits for the next role
- [x] 4.3 Failing tests, then code: each step carries the teammate and the model of the thread that did it; the row's holder is the teammate of the current step
- [ ] 4.4 Failing tests, then code: a row carries its pull request for the links; an Approve button only on a step with no pull request, where the office can record the owner's approval; otherwise only the thread link
- [ ] 4.5 Failing tests, then code: the step label (Design, Spec, Build, Review, QA, Ship) is added to each step of the trail

## 5. Screens (the owner approved the layout on the prototype)

- [ ] 5.1 The "no role yet" row with a role choice stored as an allow-listed override, and the queued wording "Waiting N min for a <Role> · first in line" (the panel is `name-the-ask-in-needs-you`)
- [ ] 5.2 Free teammates with portraits; the Teammates view on the Board with its count line and tap-to-open card, and the phone version
- [ ] 5.3 Design check with screenshots against the approved prototype

## 6. Models, docs and rules

- [x] 6.1 Failing test, then team list: a model per role; the Release keeper on the cheapest model; `quick_fix_model`; the helper definitions match
- [x] 6.2 `docs/thread-seating.md`: the roles, both chains, the hand-off note and the starter's rule; the same line in the instructions of every agent that can start a thread and in `CLAUDE.md`; update the roster comments
- [x] 6.3 Write the Generalist's rule in the docs and the agents' instructions: work out the job, name the chain, hand on, never do the later phases
- [ ] 6.4 Close PR #239 once this is approved

## 7. Check

- [ ] 7.1 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
