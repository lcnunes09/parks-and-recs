# Design: Show work tokens

## Context

- See proposal.md for why. Today `packages/core/src/budget` and `apps/server/src/budget` count only the fun
  budget (`token_spend` table). The page's Tokens tab says work tokens are not counted.
- Every note the reporter sends is validated by `agentEventSchema` (`packages/core/src/events`), an allow-list:
  unknown keys are stripped. Notes are kept forever in the event log (`SqliteEventLog`, no pruning, `event_id`
  unique) and replayed on start by `OfficeProjection`.
- Claude Code gives hooks `transcript_path` (the session log, JSON Lines). `SubagentStop` also gives `agent_id`
  and `agent_transcript_path` (the helper's own log). Checked on a real log on 2026-12-07: each `assistant`
  line has `sessionId`, `isSidechain`, `message.id`, `message.model` and `message.usage` with `input_tokens`,
  `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`. **One answer is written as several
  lines (one per content block) that repeat the same `message.id` and the same usage**, so counting lines would
  double or triple the figure. A helper's lines live in its own file under `<session>/subagents/` with
  `isSidechain: true`.
- Claude Code's status line input carries `rate_limits.five_hour` and `rate_limits.seven_day`, each
  `{ used_percentage (0-100), resets_at (Unix seconds) }`, only for Pro/Max/Ultra, only after the session's first
  answer, each window independently absent, and dropped once `resets_at` passes
  (https://code.claude.com/docs/en/statusline, read 2026-12-07). Hooks do not receive it.

## Goals / Non-Goals

**Goals:** exact counts from the log, counted once; per agent, model and local day; numbers only leave the log;
the plan meter only from Claude Code's own figures.

**Non-Goals:** prices; Codex logs; usage from undocumented account endpoints (they need the owner's OAuth token);
changing the fun budget.

## Decisions

### 1. The note carries cumulative totals for one log ("part")

New soft fact on `agentEventSchema`:

```ts
usage?: {
  part: string;            // "main" for the session's own log, or the helper's agent_id (an id)
  models: Record<ModelId, { input: number; cacheWrite: number; cacheRead: number; output: number }>;
}
```

- Model keys must match the existing `MODEL_PATTERN`; at most 8 models; each number an integer 0..1e12.
  Anything off → the whole `usage` is dropped (`.catch(undefined)`), the note is kept. Added to `SOFT_FACTS`.
- Sent on `Stop` (`reply_ready`, part `main`), `SubagentStop` (`subagent_finished`, part = `agent_id`) and
  `SessionEnd` (`session_finished`, part `main`).
- **Totals so far, not "since last time"**, so a lost or repeated note can never double count: the office takes
  the difference itself (decision 3). This is the same idea as an odometer: you read the total and subtract.

*Alternative:* send per-turn deltas from the hook. Rejected: a dropped note would lose tokens for good, a re-sent
one would count twice, and the hook would need state it can lose.

### 2. Reading the log in the reporter (`packages/hooks/src/usage/`)

- `tallyLog(lines, sessionId, seen)` (pure): for each JSON line with `type: "assistant"`, a `message.usage`,
  a valid model (skipping `<synthetic>`), and — for the main log — `isSidechain !== true` and
  `sessionId === session_id` (so a forked or resumed log's copied history is not counted again), add the usage
  under the model **once per `message.id`**. Bad lines are skipped.
- `readUsage(path, sessionId, part, cache, fs)`: checks the path first (absolute, ends in `.jsonl`, real path
  inside `~/.claude/projects` or `$CLAUDE_CONFIG_DIR/projects`), then reads **only the bytes added since the
  last count**, up to 16 MB per run, stopping at the last complete line. The running totals, the byte offset and
  the last 200 message ids are kept in a small cache file `~/.parks-and-recs/usage/<hash(session+part)>.json`
  (mode 600). A missing or bad cache simply means "start from 0", which still gives the right totals because
  decision 1 sends totals.
- The reporter already has a half-second limit; a large first read finishes over the next turns (the totals so
  far are still correct, just not yet complete).
- The log text never leaves `tallyLog`: it returns numbers only, and the note is built from those numbers.

*Single Responsibility:* the pure tally knows the log's shape; the reader knows files; the reporter only adds the
result to the note it already builds (`toEvent` takes an optional `usage`).

### 3. Counting in the office (`packages/core/src/tokens/`)

- `applyUsage(state, event, localDay)` (pure fold, like `applyEvent`): keeps the last totals per
  `(sessionId, part, model)`; the difference with the new totals (never below 0; a smaller total means a new
  log, so the new total counts in full) is added to `day × agent × model`.
- Who gets it: part `main` → the note's `agentId`. A helper part → the note's `helper` when it is on the roster,
  else the note's `agentId` (the agent who handed off), matching how the room already shows hand-offs.
- `workView(state, today, rules)` → `{ agents: Record<id, { today, week, models: [{ model, today, approved }],
  parts: { input, cacheWrite, cacheRead, output } }>, days: [{ day, work }] (7) }`. Week = Monday 00:00 local.
- Server: `WorkTokens` (like `OfficeProjection`) replays the event log on start, then follows `event_recorded`
  on the bus and publishes a `work` message at most once a second. Because the event log already keeps every
  note with a unique id, **no new table is needed** and a restart rebuilds the same figures.

*Why no new table:* the event log is already the single source of truth; a second copy could drift.

### 4. The plan meter

- `packages/hooks/src/plan-line.ts` is the status line command. It reads the status JSON from stdin, keeps only
  `rate_limits.{five_hour,seven_day}.{used_percentage,resets_at}` (numbers, checked: 0-100 and a future time),
  prints `Office · Plan 42% · week 18%` (or `Office` with no figures), and posts
  `{ fiveHour?, sevenDay?, at }` to `POST /plan` on this computer's office with `OFFICE_TOKEN`, 300 ms timeout,
  at most once a minute (a timestamp file). It never throws and always exits 0. It does nothing but print in a
  cloud session.
- Server: `POST /plan` (key checked, body validated by a zod schema, extra keys stripped) keeps the last reading
  in a one-row `plan_reading` table and sends `plan` to pages. The page shows "unknown" for a missing window or
  one whose `resetsAt` has passed, and "as of" the reading's time.
- Setup: a new `planMeterStep` after `claudeHooksStep` asks "Show your plan limits in the office? This adds a
  status line to Claude Code. [y/N]". Yes, and no status line yet → writes `statusLine: { type: "command",
  command: <node> <plan-line.ts> parks-and-recs-reporter }` to `~/.claude/settings.json`. If one exists, it
  changes nothing and prints the line to add. `office:disconnect` removes it by the tag.
- "Plan meter: on" in the Control tower = the office's own settings check at start finds our tagged status line.

*Alternative:* call an account usage web address with her Claude sign-in. Rejected: undocumented, needs her
token, and could break or leak it.

### 5. The page (UX designer, prototype v6.7)

- `k()` grows an "M" step: 1,234,000 → "1.2M".
- Name tag: a grey pill after the name, a small coin icon plus `k(today)`, `aria-label="Work tokens today: 1.2M"`.
  Hidden at 0.
- Team row: `42k today` in the existing grey `since` style, after the time.
- Agent card: a "Tokens" section under the need bars, before How it runs: "Work today 1.2M · This week 3.4M",
  one line per model with `ModelChip` (red when not approved), the four parts in small print, "From the session
  log", and the fun wallet line moved into this section.
- Tokens tab: a "Work tokens" section first (two plan meters, then the per-agent table with a total row), then
  the existing fun section under the heading "Fun budget (office's own key)", then Models. The seven-day table
  gains a Work column.
- Control tower: one line under the house rule, "Plan meter: on (status line)" / "Plan meter: off".

## Security

- **Counts only.** The log contains prompts and code; only `tallyLog`'s numbers reach the note, and the schema
  would strip anything else anyway. A test feeds a log with a fake key and a prompt and checks neither appears in
  the note, the cache file or the office.
- **Path check** before reading, so a crafted payload cannot make the hook read another file.
- The cache file holds numbers and message ids only, mode 600, in the office's own folder.
- `POST /plan` needs `OFFICE_TOKEN` like `/events`; the server stays on localhost.
- The status line receives the whole status JSON (folder, cost, model) but keeps only four numbers.

## Risks / Trade-offs

- [Claude Code changes its log format] → The tally skips what it does not recognise; counts then stay at their
  last value and the card says "from the session log". A fixture test pins today's shape.
- [Cache-read tokens dwarf the rest (millions)] → The headline is the total, but the card shows the four parts so
  "re-read from cache" is visible as the cheap part.
- [Background calls not in the log] → Named in the proposal; the card says where the number comes from.
- [The plan meter is stale] → "as of" and the reset rule; never extrapolated.
- [She already has a status line] → we never overwrite it.

## Migration Plan

Old notes have no usage, so history starts at the release that ships this. The `plan_reading` table is created
on start if missing. Rolling back leaves the extra field in stored notes, which older code ignores.
