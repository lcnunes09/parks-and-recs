# Tasks

## 1. Contract

- [x] 1.1 Check the current Claude Code hooks reference, record sample payloads (fake values) for each hook in the mapping table, and update design.md if names changed; verify the samples are committed as test fixtures

## 2. Reporter

- [x] 2.1 Write failing table tests for `toEvent` (each hook maps to its event type; prompt, tool_input and paths never appear in the output; helper on roster vs default character; project is the folder name only), then implement; verify with `npm test`
- [x] 2.2 Write failing tests for sending (500 ms timeout, office closed, 401, always exit 0 with no output), then implement `report.ts`; verify with `npm test`

## 3. Install

- [x] 3.1 Write failing tests for connect/disconnect (shows diff, backup written, asks first, round trip restores byte-for-byte, other hooks untouched), then implement; verify with `npm test`
- [x] 3.2 Add the chosen default character to the roster; verify roster tests and spec validation pass

## 4. Review

- [ ] 4.1 Reviewer checks every scenario has a test; run lint, typecheck, tests and spec validation; try it in one real session with the office running

## Workflow follow-up

- Depends on `add-office-server` being built first.
- After merge, the Release keeper archives this change.
