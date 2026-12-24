# Design: A thread that runs as a team role is read like any other thread

## Context

Traced Dec 24 from code only (her live notes are not readable from the cloud, so the exact payload is unverified).

- `packages/hooks/src/to-event.ts`: `helperOnRoster` is set whenever `agent_type` is a roster id. It then sets
  `agentId` to that id and drops `sessionName`, `workKind`, `feature`, `branch`, `role`, `projectName`, `agentName`
  and `agentVersion` (all guarded by `helperOnRoster === undefined`).
- `packages/core/src/state/derive-agent-states.ts` `seatsOf` only seats sessions of the main-session agent or a
  `cloud:` id. A session with `agentId: "reviewer"` skips seating, so `seat` is undefined and `agentId` stays
  "reviewer" (no extra name, no `roleMissing`).
- Sessions are keyed `[agentId, sessionId]`, so each such thread is a separate row on the same teammate.
- The hook fixture shows a real helper's note carries `agent_id` (the helper's own id) beside `agent_type`; a thread
  started with a role agent carries `agent_type` on every note and no `agent_id`.

## Decisions

1. **Helper test.** `helperOnRoster` additionally requires a non-empty `agent_id` in the payload. Without it the note
   is the main session's own: `agentId = context.defaultAgent`, all lines read as for any thread.
2. **Role from the label.** When no role line is read and `agent_type` is a roster id, `role` = that id (the same
   id the role line would carry). A real `Role:` line wins.
3. **No seating change.** The thread now arrives as a main-session note, so `seatsOf` already seats it and
   `seatThreads` already hires extras with unused names (`reservedNames`). Nothing in core changes.
4. **Check before building:** task 1.1 confirms on the real payload shape (a recorded `SubagentStart` and a note
   from a role-agent thread) that `agent_id` is absent on the latter; if it is present, fall back to comparing
   `agent_type` with the session's first-seen `agent_type` and ask the owner before building.

## Risks

- A helper note that arrives without `agent_id` would become a thread of its own. Mitigated by the test for the
  recorded helper payloads (`SubagentStart`, `SubagentStop`, tool notes inside a helper).
