# Design: Tokens and budgets

## Context

- The office server (`apps/server`) already reads `.env` (`config.ts`), keeps an SQLite database
  (`better-sqlite3`, `event-log/`), checks `OFFICE_TOKEN` on every request and talks to the page over the live
  window. `.env.example` already lists `ANTHROPIC_API_KEY` for "fun" and "growth" moments.
- The office-chat proposal (PR 100) adds `talk(world, chats, seconds, random)`, the `LINES` table and the chat
  store in the page. This change lets a conversation's lines come from the server instead of `LINES`.
- The roster has `name`, `title` and `role` per agent; the event log has every `turn_finished` with its time.
- Nothing in the office calls a model today. This is the first outbound connection.

## Decisions

### 1. One budget module, pure at its core

`packages/core/src/budget/` holds pure rules with no I/O, so they are easy to test:

- `limits`: `{ funPerAgent: 10_000, growthPool: 5_000, bonus: 2_000 }`.
- `localDay(date)`: `YYYY-MM-DD` on this computer's clock (as everywhere in the office).
- `room(spent, charge, limits)`: for a planned charge `{ fun: Record<agentId, n>, growth: n, bonus: Record<agentId, n> }`,
  returns true only if every purse it touches has room. A bonus is used only after the wallet is spent.
- `split(total, agents)`: shares a call's tokens between speakers, remainder to the first speaker.

*Why:* the rule that keeps you under the limit is the most important code here, so it lives where it is
quickest to test and cannot be skipped by a new caller (Single Responsibility).

### 2. The spend record

A new table in the office database:

```sql
CREATE TABLE token_spend (
  at TEXT NOT NULL,          -- ISO time
  day TEXT NOT NULL,         -- local day
  purse TEXT NOT NULL CHECK (purse IN ('fun','growth','bonus')),
  agent TEXT,                -- null for the growth pool when shared
  activity TEXT NOT NULL CHECK (activity IN ('banter','reflection','speech')),
  tokens INTEGER NOT NULL CHECK (tokens >= 0)
);
CREATE INDEX token_spend_day ON token_spend(day);
```

`SpendLedger` (interface) with `spentOn(day)`, `record(rows)` and `days(from, to)`; `SqliteSpendLedger` is the
only implementation, `MemoryLedger` is for tests (Dependency Inversion: the budget code needs the interface, not
SQLite). Rows are kept; they are tiny (a few hundred a day).

### 3. Reserve, call, record

`FunDesk` on the server is the only place that calls the model:

1. Work out the charge for the worst case: `estimateInput(prompt) + max_tokens`. The estimate is the prompt's
   characters ÷ 3, rounded up, which over-counts English, so the check is cautious.
2. If `room(...)` is false, return `none`. Holds a reservation in memory while the call runs, so two calls at
   once cannot both take the last room.
3. Call the model with a 10 s timeout.
4. Record the **reported** usage: `input_tokens + cache_creation_input_tokens + cache_read_input_tokens +
   output_tokens`, then drop the reservation. A failed call records nothing (the API does not charge an
   error), and the speakers say nothing (chat-without-scripts).

### 4. The model call

- Model `claude-haiku-5-5`, `max_tokens: 120` for banter (2–4 lines of ≤ 80 characters), `200` for a reflection
  or speech. `output_config: { effort: "low" }` and `thinking: { type: "disabled" }` (Haiku 5.5 accepts
  disabled thinking at effort `high` or below), so every token is a visible line and none are spent thinking.
- The system prompt is a fixed text (the agents' voice, the length rules, "never mention code or work items").
  It is short, so prompt caching would not apply (prefixes under the model's minimum are not cached).
- The answer is asked for as JSON with structured outputs (`output_config.format`, a schema
  `{ lines: [{ speaker, text }] }`), so we parse it instead of guessing. Each line is then checked: speaker is in
  the conversation, text ≤ 80 characters (160 for a reflection), one line, and the secret detector from
  `packages/core` finds nothing. Any failure → `none`.
- A `refusal` stop reason, `max_tokens`, or any API error → `none`, charged with what the response reported.

**New library (needs your sign-off):** `@anthropic-ai/sdk`, Anthropic's official TypeScript library, pinned to
an exact version. It gives typed errors (`RateLimitError`, `APIError`), retries with back-off (we set
`maxRetries: 1`), the timeout, and the response's `usage` typed, so the counting above cannot misread a field.
*Alternative:* plain `fetch` to `POST https://api.anthropic.com/v1/messages` with the `x-api-key` and
`anthropic-version` headers. It adds no library but we would write and test our own error, retry and type code,
and keep it up to date with the API by hand. We recommend the library: less of our own code to get wrong.

### 5. What the model may see

`PromptFacts` is built only from: roster `name`, `title`, `role`; the spot's label ("café"); each speaker's mood
word; morning/lunch/afternoon/evening; the lines already said in that conversation; and for a reflection
`{ turns, tools: string[] (tool names only, at most 5), projects: number, minutesWorked }`. Project names are
replaced by a count. A test builds facts from an agent with a project, a label and a tool, and checks the
prompt contains none of the project, label or prompt text.

*Why:* tool names and counts are already allow-listed and shown in the office; everything else stays out of the
call. This keeps the hooks' allow-list promise end to end.

### 6. How the page asks

A new live-window message from the page: `{ type: "banter", id, spot, speakers: string[], moods: string[],
part: "morning" | "lunch" | "afternoon" | "evening" }`, at most one in flight per window. The server answers
`{ type: "banter", id, lines: [{ speaker, text }] }` or `{ type: "banter", id, none: true }`. The server checks the
same `OFFICE_TOKEN` as the rest of the live window, accepts only roster ids, and limits banter calls to one a
minute for the whole office.

In the page, `talk` keeps its seeded random: when it starts a conversation it emits a request; the life loop sends
it and, until an answer arrives (or after `none`), the conversation uses `LINES` as today. A line from the model is
marked `fun: true` in the chat store and shows "fun tokens".

Reflections and the weekly speech are started by the server on a timer (the existing `ticker`), not by the page,
and sent as `{ type: "say", from, text, kind: "growth" | "star" }` to every window.

### 7. Agent of the Week

`starOfWeek(finishedTurns, week)` (pure, in core) counts `turn_finished` per roster agent from Monday 00:00 to
Sunday 24:00 local time and breaks ties by the earliest last turn. The server works it out on Monday's first tick
and keeps `{ week, agent }` in a one-row table, so a restart does not pick again. The snapshot carries `star` and
the page draws ★ next to the name, as in the prototype.

### 8. The Tokens tab

The snapshot gains `budget: { on: boolean, today: { fun, funTotal, growth, bonus, month }, days: [...] (7),
agents: Record<id, { fun, bonus }> }`, updated after each recorded call. The page renders the prototype's four
KPI cards and the seven-day table, and the card line "Fun wallet 1.2k / 10k". No other numbers reach the page.

## Risks / Trade-offs

- **Spending money.** The hard check, the console workspace's own monthly limit and the small model keep the worst
  case to cents a day. If the key leaks, the console limit caps the damage; the key stays in `.env`, never in
  logs, the page or the relay.
- **Odd lines.** A model can write something off-tone. Mitigation: short lines, a fixed voice, checks on every
  line, and silence when a line fails a check (chat-without-scripts removed the written set).
- **One more network connection.** The server stays bound to localhost; the call is outbound only.
- **Estimates.** The pre-call estimate is rough but cautious; the record uses real usage, so the totals are exact.

## Migration

The new tables are created on start if missing. Without a key nothing changes.
