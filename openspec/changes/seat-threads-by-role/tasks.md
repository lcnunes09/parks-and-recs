# Tasks

## 1. The role of a thread (core, pure)

- [x] 1.1 Failing tests: each role tag → its teammate; colon and capitals do not matter; no tag, or an unknown word → no role; Quick fix is a builder and quick; a verb such as "Fix" is not a role
- [x] 1.2 Add `ROLE_TAGS` and `roleOfTitle`; the engine records the thread's role from its title

## 2. Seating by role (core, pure)

- [x] 2.1 Failing tests for every `agent-state` scenario: a role seats its teammate and no one else; one specialist per thread (a branch change moves nothing); a thread with no role or an unknown word is flagged and not guessed; the same results for different project names, with no branch and on a generic cloud branch; any arrival order gives the same seats
- [x] 2.2 One seat per thread: remove phases, segments and earlier teammates; `thread_order` default `[generalist]`; update the older seating tests that assumed the branch or the "next free teammate" chose the person
- [x] 2.3 Hire, limit and queue across projects: an extra carries its role; four extras then a queue; two projects share one limit; first come first served across projects; a freed hire slot goes to the first waiter; limit 0 never hires; the queue carries each thread's project; recomputed identically in any thread order; `max_extras` read from the team list

## 3. Pipeline

- [x] 3.1 Failing tests for every `work-pipeline` scenario: one feature across Iris and Leo; a reviewer thread on the builder's branch is a review stage; a hand-over leaves the approval waiting; a Builder investigation with no feature branch makes no feature
- [x] 3.2 A thread's stage comes from its role; a thread with no role keeps its branch stage

## 4. Screens

- [ ] 4.1 Owner approves, on the prototype, the reception desk, the "no role yet" mark, the Needs-you question with one choice per role, and the "waiting for a builder (project)" line; then build them with a design check, and store the owner's choice as an allow-listed override
- [ ] 4.2 Owner approves separate stage chips for the prototype and QA; until then they show under Spec and Review

## 5. Models, docs and rules

- [x] 5.1 Failing test, then team list: a model per role; the Release keeper on the cheapest model; `quick_fix_model`; the helper definitions match
- [x] 5.2 `docs/thread-seating.md`: the roles, both chains, the hand-off note and the starter's rule; the same line in the instructions of every agent that can start a thread and in `CLAUDE.md`; update the roster comments
- [x] 5.3 Write the Generalist's rule in the docs and the agents' instructions: work out the job, name the chain, hand on, never do the later phases
- [ ] 5.4 Close PR #239 once this is approved

## 6. Check

- [ ] 6.1 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
