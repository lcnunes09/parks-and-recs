# Tasks

## 1. Asking tools table

- [x] 1.1 Write a failing test: `ASKING_TOOLS` contains exactly `AskUserQuestion` and `mcp__hearthbot__request_decision`, and a look-alike name does not match
- [x] 1.2 Add `asking-tools.ts` with the table and an `isAskingTool` check; make the test pass

## 2. Engine rule

- [x] 2.1 Write failing engine tests for each scenario in `specs/agent-state/spec.md` (card then reply then end → blocked with "Asked you a question"; question tool → blocked; new prompt clears; ordinary turn → replied; flag lasts one turn only; 10 hours later still blocked)
- [x] 2.2 Add `askedThisTurn` to the session state and the pure `afterTurnEnd` rule; call it from `applyEvent`; make the tests pass
- [x] 2.3 Refactor: keep `applyEvent` free of tool names; run `npm test`, `npm run typecheck`, `npm run spec:validate`

## 3. Check it end to end

- [x] 3.1 (covered by the engine scenario tests that replay card, reply, end) Replay a recorded cloud thread (card, reply, end) through the server test harness and confirm the agent appears in Needs you with its line
- [x] 3.2 Update `docs/cloud-crew.md` ("Check it works") to say a thread that asks you something shows in Needs you
