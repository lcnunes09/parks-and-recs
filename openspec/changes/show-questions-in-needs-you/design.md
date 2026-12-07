# Design

## Context

The state engine (`packages/core/src/state/engine.ts`) turns each event into a work state through one table,
`TRANSITIONS` in `work-states.ts`. `blocked` (shown as Needs you) comes only from `needs_attention`
(Claude Code's `Notification` hook) and `approval_requested` (`PermissionRequest`). The end of a turn (`Stop`)
becomes `reply_ready` → `replied`.

Cloud threads in a Claude project run without permission prompts and never fire `Notification` for a
question. When they ask the owner something they call a tool (`mcp__hearthbot__request_decision`), usually
followed by another tool (the short reply), and then the turn ends. The reporter already sends the plain
tool name with `tool_started` (`toEvent` in `packages/hooks/src/to-event.ts`), so the office has everything it
needs without any new allow-listed field.

## Goals / Non-Goals

**Goals:**
- A turn that used an asking tool and then ended shows as `blocked` with the status line "Asked you a question".
- No change to the hooks or the event schema; nothing new leaves the session.

**Non-Goals:**
- Detecting questions in message text (never sent, by design).
- Cloud reporting from other repositories, or teammate mapping (separate proposals).

## Decisions

1. **"Asked this turn" is remembered on the session, not inferred from the last tool.** In a project thread the
   last tool before `Stop` is almost always the reply message, not the card, so "last tool was an asking tool"
   would miss every real case. `SessionState` gains `askedThisTurn?: true`.
   - Set when a `tool_started` event's `tool` is in `ASKING_TOOLS`.
   - Cleared by `prompt_received`, `session_started` and `session_finished` (a new turn or a new session).
   - On `reply_ready`, if set, the next state is `blocked` with status line "Asked you a question" instead of
     `replied`. The flag is then cleared, so the following turn starts clean.
   - Alternative considered: a new event type `question_asked`. Rejected: it needs a hook change on every
     computer and cloud environment, and the tool name already carries the fact.
2. **One table of asking tools** (`ASKING_TOOLS` in `packages/core/src/state/asking-tools.ts`):
   `AskUserQuestion` and `mcp__hearthbot__request_decision`. Open/Closed: adding a tool is one line, and the
   engine never names a tool. Exact match only, so a look-alike name never counts.
3. **The rule lives in one small pure function** (`afterTurnEnd(previous, event)`) called by `applyEvent`
   instead of extra branches inside it (Single Responsibility; easy to unit test with fixed events).
4. **Timeouts unchanged.** `blocked` already has no quiet period, so a question waits until answered.
5. **Resuming.** Any later `prompt_received` or `tool_started` moves the session out of `blocked` through the
   existing table; nothing new is needed.

## Security

- No new data: only the tool name, which the reporter already sends and validates, is read.
- Fail-safe direction: if a tool name is unknown or missing, the turn shows as replied, exactly as today. The
  change can only add Needs you entries, never hide one, and never answers anything.

## Risks / Trade-offs

- If the thread tools are renamed, questions fall back to Replied until the table is updated. Low cost; the
  table has a test that names both tools.
- A thread that asks a question and then gets its answer some other way (for example the owner writes in the
  thread instead of tapping the card) still clears correctly, because her words arrive as a new prompt.
- A local session's question tool may also raise Claude Code's own "waiting for you" alert. Both lead to the same
  `blocked` state, so nothing shows twice.
