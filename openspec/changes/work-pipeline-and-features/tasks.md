# Tasks

## 1. Feature and stage rules (core, pure)

- [x] 1.1 Failing tests for every `work-pipeline` scenario: feature from branch topic; spec + feat branches are one feature; stage from kind; review from the reviewer helper; same notes → same board
- [x] 1.1b Failing tests: a free teammate is used in a second project; busy in project A means the next free or an extra for project B; a thread with no branch still gets a teammate
- [x] 1.2 Add `features.ts` and `KIND_TO_STAGE`; make the tests pass

## 2. Reporter

- [x] 2.1 Failing tests: `feature` from `spec/x`, none for odd names or long names; schema accepts it with the usual limits
- [x] 2.2 Read the topic from the branch; add the optional `feature` field

## 3. Approvals and ready-for

- [x] 3.1 Failing tests: spec finished without approval → Needs you; approval → ready for Build; everyone busy still listed ready
- [x] 3.2 Record approvals through the existing approvals path; derive "ready for"

## 4. Screens (UX designer first)

- [ ] 4.1 Update the approved prototype with feature rows, stage steps and "Ready for" in the Board and Projects, and get the owner's OK (prototype v7.2 is published; her OK is the open part)
- [x] 4.2 Build the screens; design-shots check against the prototype

## 5. Check

- [x] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate`
