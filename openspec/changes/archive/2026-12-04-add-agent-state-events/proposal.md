# Proposal

## Why

Everything in Parks & Recs (the 3D animations, the status board, Needs Review, the tokens panel) depends on one
question: *what is each agent doing right now?* Before building any screen, we need one small, well-tested
definition of the events agents send and of how those events turn into a state such as "working" or "blocked".
Getting this contract right first keeps the 3D view decoupled from the agent runtime: the office only ever
animates states, whatever produced them.

## What Changes

- Define the **agent event**: the one message format every source (Claude Code hooks, scheduled task runs,
  later GitHub) is turned into, with a strict allow-list of fields.
- Define **validation and privacy rules**: unknown fields are dropped, oversized or malformed events are
  rejected, and prompts, code, file contents and command arguments can never be stored.
- Define the **agent states** (idle, thinking, calling_tool, blocked, handoff, done, clocked_out) and the rules
  that move an agent from one state to another, including going idle after a quiet period.
- Deliver this as a small TypeScript library with tests. No server, hook script or screen yet; those are the
  next changes and will build on this one.

### Out of scope

- The reporter hook script and the local server that receives events (next change).
- Reading scheduled task run history (later change; this change only defines the states it will produce).
- Office life states such as resting or on a break: those come from the life simulation, not from work events.
- Any 3D or panel UI.

### Sign-off points

- The owner approves this proposal before implementation starts.
- The owner approves the pull request that implements it before it merges to main.

## Capabilities

### New Capabilities
- `agent-events`: the shape of an agent event, which fields are allowed, how events are validated, and what
  must never be recorded.
- `agent-state`: the set of work states an agent can be in and the rules that derive the current state from
  its events over time.

### Modified Capabilities
- None (this is the first change in the project).

## Impact

- New TypeScript package code under `packages/core/src/events/` and `packages/core/src/state/`, with Vitest tests.
- Adds dev dependencies: TypeScript, Vitest, and a schema validation library (Zod). Each needs the owner's
  sign-off as part of approving this proposal.
- No network access, no data storage, no LLM calls.
