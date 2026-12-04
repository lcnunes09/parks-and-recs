# Tasks

## 1. Project setup

- [x] 1.1 Create the `packages/core` npm workspace and add TypeScript (strict mode), Vitest and Zod as pinned dependencies with a lockfile; verify `npm test` runs an empty suite and passes
- [x] 1.2 Add `npm run typecheck` and `npm test` to the CI workflow; verify the pull request shows both checks green

## 2. Agent events (`agent-events`)

- [x] 2.1 Write failing tests for every agent-events scenario (valid event, unknown fields dropped, bad type, bad source, oversized field, markup kept as text, missing time zone); verify they fail for the right reason
- [x] 2.2 Implement the event schema and `parseAgentEvent` in `packages/core/src/events/` so those tests pass; verify with `npm test`
- [x] 2.3 Write failing tests for sensitive content (prompt field not kept, secret-looking label rejected) and safe error messages (reason names the field, never contains the value), then implement the secret detector and error formatter; verify with `npm test`
- [x] 2.4 Document the event fields and an example event in `packages/core/src/events/README.md`; verify the example parses in a test

## 3. Agent state (`agent-state`)

- [x] 3.1 Write a failing table-driven test covering every event-to-state transition, then implement the transition table and `applyEvent` in `packages/core/src/state/`; verify with `npm test`
- [x] 3.2 Write failing tests for scheduled shifts (run started to thinking, run finished to clocked_out, scheduled agents start clocked_out), then implement them; verify with `npm test`
- [x] 3.3 Write failing tests for quiet periods using a fake clock (thinking idles after 5 min, calling_tool stays at 20 min and idles at 30, done idles after 60 s, blocked never idles), then implement them; verify with `npm test`
- [x] 3.4 Write failing tests for one displayed state per agent (priority order, project of the winning session), then implement `deriveAgentStates`; verify with `npm test`
- [x] 3.5 Write failing tests for duplicate and late events, then implement them; verify with `npm test`
- [x] 3.6 Add a replay test with a recorded sample session (fake values only) run twice with the same clock; verify identical results

## 4. Review

- [x] 4.1 Reviewer checks every requirement and scenario is covered and runs `npm run spec:validate`, `npm run typecheck` and `npm test`; verify all pass and findings are resolved

## Workflow follow-up

- After the owner approves and merges, the Release keeper archives this change so `openspec/specs/` gains `agent-events` and `agent-state`.
- Next change: the reporter hook and local server that receive these events.
