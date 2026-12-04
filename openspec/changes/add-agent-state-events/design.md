# Design

## Context

This is the first code in the repository, so there is nothing to integrate with yet. See proposal.md (Why).
The code must be easy for a learning reader to follow, fully testable without a network or a database, and
reusable later by the server (to store states) and by the 3D client (to animate them).

### Where this fits in the event-driven architecture

Parks & Recs is event-driven: sources emit agent events, the server appends them to an event log and
publishes them on an in-process event bus, and subscribers (state engine, token ledger, WebSocket push)
react. This change builds the shared core that every subscriber depends on, as the `packages/core`
workspace: pure TypeScript with no I/O, so the server and the browser can both import it.

## Goals / Non-Goals

**Goals:**
- One validated event type that every source adapter produces.
- A pure, deterministic state engine: given events and a clock, it returns each agent's state.
- 100% of spec scenarios covered by automated tests.

**Non-Goals:**
- Persistence, HTTP, WebSockets, hook scripts (next change).
- Life states (resting, on a break) or needs; those belong to the life simulation.

## Decisions

### 1. Two small modules with one job each (Single Responsibility)
- `packages/core/src/events/` validates and cleans raw input into an `AgentEvent`. It knows nothing about states.
- `packages/core/src/state/` turns a stream of `AgentEvent`s into states. It never sees raw input.
- *Why:* each module can change for only one reason (new fields vs new state rules), and each is tested alone.
- *Alternative considered:* one "event processor" class doing both. Rejected: mixing untrusted-input handling
  with business rules makes both harder to test and review.

### 2. Validate with a schema library (Zod) instead of hand-written checks
- One schema describes allowed fields, types, lengths and patterns; `strip` mode drops unknown fields.
- TypeScript types are generated from the schema, so code and validation cannot drift apart.
- *Alternative considered:* JSON Schema with Ajv. Also solid, but Zod reads more naturally in TypeScript and
  gives clearer error paths. Hand-written checks were rejected as easy to get wrong.
- Error messages are built from the field path and rule only, never from the input value (spec: safe errors).

### 3. The state engine is a pure function plus a reducer (Open/Closed)
- `applyEvent(state, event) -> state` handles one event; `deriveAgentStates(events, now, roster)` replays
  events, applies quiet-period timeouts based on `now`, then picks one displayed state per agent.
- Transitions live in a lookup table (`event type -> next state`) rather than nested if/else, so adding an
  event type means adding one table row, not editing the logic.
- *Why pure:* no hidden clock or randomness. The clock (`now`) is passed in, which makes timeouts testable
  without waiting and replays deterministic.
- *Alternative considered:* a state-machine library (XState). Powerful, but heavy for seven states and harder
  for a newcomer to read. We can adopt it later if the rules grow.

### 4. Priority as data
- Display priority (blocked > calling_tool > thinking > handoff > done > idle > clocked_out) is a single ordered
  list, reused by any future UI sorting.

### 5. Dependency inversion for time and roster
- The engine depends on small interfaces (`Clock`, `Roster`) rather than on `Date.now()` or a file.
  Tests pass fakes; the server will pass real ones.

## Security

- Untrusted input only enters through `packages/core/src/events/`; everything downstream receives validated data.
- Allow-list, not block-list: only named fields survive, so a new sensitive field added by a future Claude Code
  version can never leak through by accident.
- A secret detector rejects status labels that look like keys or tokens (for example `sk-`, `ghp_`, long
  high-entropy strings), and errors never echo the rejected value.
- Status labels are stored as plain text; any UI must render them as text, never as HTML.

## Testing approach (TDD)

- Each spec scenario becomes at least one Vitest test, written before the code that makes it pass.
- A table-driven test covers every row of the transition table.
- A replay test feeds a recorded sample session (with fake values, no real prompts) through the engine twice
  and compares results.

## Risks / Trade-offs

- [Claude Code hook payloads change between versions] → Adapters (next change) map hooks to our event types;
  this change does not depend on hook payload shapes.
- [Fixed timeouts (5 min, 30 min, 60 s) may feel wrong in practice] → Kept as named constants in one place so
  a later change can tune them; specs state the current values.
- [The secret detector can have false positives] → A rejected label only loses the label; the owner sees a
  safe reason. False negatives are limited because labels are short and prompts are never accepted.

## Migration Plan

Not applicable: first release, nothing to migrate. Rollback is reverting the merge.
