# Design: A weekly retrospective

## Context

- Week boundaries, finished turns, working time, working turns and the per-week work tally come from the same
  replay of notes that `fairer-agent-of-the-week` uses (`weekContest`, `WorkTally.weekTotals`). The retrospective
  reuses those, so the numbers cannot disagree with the star.
- Features, stages, approvals and "waiting on you" come from the work pipeline (`apps/server/src/work/`,
  `packages/core/src/work/`). Asks come from `show-questions-in-needs-you`. Gate stops are existing alert events.
- `FunClock` already runs the daily thoughts (18:00) and the Monday star, and owns the budget ledger
  (`growth` pool, per-day). Nothing here needs a new pool.
- A teammate's instructions are a file in the team folder (`team/agents/<role>.md`), read today by the harness card.

## Decisions

### 1. Facts first, as a pure function

`retroFacts(notes, weekStart, roster, pipeline) → RetroFacts`, no I/O, no clock, no model.

```ts
interface RetroRow { agentId: string; workMs: number; workingTurns: number; tokens?: number;
  projects: string[]; features: string[]; movedStage: number; asks: number;
  waitedOnYouMs: number; gateStops: number }
interface RetroFacts { week: string; rows: RetroRow[]; honesty: "activity-only" }
```

- Rows only for regular roster agents with `workingTurns >= 1` (extras, shifts and Codex sit out, as in the star).
- `waitedOnYouMs`: sum of time between a feature's `awaiting_approval` / ask and the owner's answer, capped per
  item at 24 h (a forgotten item must not dominate).
- Same facts, same week, same output on every computer (replay).

*Why:* the summary is shown even with no model and no budget, and everything the model sees comes from this one
value, which makes "what was sent" easy to test.

### 2. One model call for the whole team, with a hard ceiling

`RetroWriter.write(facts, budget)`:

- Preconditions (else return `{skipped: "no-room" | "unknown-pool"}` and charge nothing): `growth.remaining(today)`
  known and `>= MIN_RETRO_TOKENS (1500)`.
- One request, `max_tokens = min(RETRO_CEILING (3000) - inputEstimate, remaining)`, a timeout, no retry. Charge only
  the tokens the API reports used, to the growth pool. Never to a wallet, never the star bonus, never a later day.
- Output is a strict JSON shape (zod): per agent `{well, improve, idea, suggestion?: {reason, before, after}}`.
  Anything that fails parsing drops that agent's notes (plain summary stays).
- Runs at Sunday 17:00, before the 18:00 thoughts; the thought loop already skips when the pool is empty.

*Why one call, not one per teammate:* the shared facts are sent once, the cost is predictable (one ceiling, one
line in the ledger), and it cannot grow with the roster.

### 3. Guard the words (claims check)

After parsing, each note passes `checkClaims(note, facts)` (pure): a note may only contain numbers that appear in
that teammate's row (or round to them) and may not use quality words from a short deny list ("bug-free", "perfect",
"flawless", "broken", "fixed", "merged"…). A failing note is dropped. This is a guard, not proof: the model could still
be vague; the visible "activity, not the work" label stays.

### 4. Suggestions: wording only, on an allow-list

- The model is shown the teammate's own instruction file text (sign-off) and asked for one `before/after` pair.
- `validateSuggestion(s, file)` checks: `before` occurs exactly once in the file; `after` is at most 600 characters;
  and the changed region contains none of the **never-touch** markers: front-matter keys (`model`, `tools`,
  `permissionMode`, `hooks`), words that grant power ("skip approval", "without asking", "always allow",
  "bypass", "disable"), or references to other files/budgets. A failing suggestion is dropped and the chat gets one
  line.
- A suggestion's front matter is never in `before`: only the body below the front matter can change. Fail closed:
  an unparseable file means no suggestion.
- At most one per agent per week; a declined `(agentId, hash(before))` is muted for 4 weeks; an unanswered one
  expires after 14 days.

*Why a code check on top of the model:* the model is untrusted output. The code, not the prompt, is what keeps
a suggestion from widening a teammate.

### 5. Applying an approved suggestion (not done by the office)

On approval the office stores `{agentId, week, before, after, state: "approved"}` and shows the exact text in
Needs you with "Adopt through a pull request". It does not write the file. After the change merges the office sees
the file's content hash change; if the new text contains `after`, it marks the suggestion "adopted" and records
`lastRetroChange(agentId) = week`, which the harness card reads. If the owner adopts something else, nothing is
marked.

*Why:* CLAUDE.md puts every behaviour change through spec and PR, and the office never edits repos. This keeps
the owner's decision and the repo's history aligned. A later change may add office-side editing; it would need
its own proposal.

### 6. Storage

Two small SQLite tables: `retro_runs(week PK, ran_at, status, tokens_used, late)` and
`retro_items(id, week, agent_id, kind, text, state, decided_at, expires_at)`. The `PK(week)` makes "at most once" a
database fact, so a restart cannot repeat it. Facts are recomputed from notes, not stored.

### 7. Where it shows

- Chat: notes as short lines per teammate, marked "fun tokens"; the plain summary as one block.
- Needs you: suggestions with Approve / Decline.
- Tokens tab and agent card: "Retrospective" section. Harness card: one extra line.
- Office life: Sunday gathering at the café table is an existing scheduling slot (0 tokens).
- Prototype screens (UX designer) are part of the build, and the owner approves them before the PR.

## Trade-offs

| Choice | Gain | Cost |
| --- | --- | --- |
| Facts only, not reading the work | Private, cheap, honest | Notes are about habits (waiting, asking), not about quality |
| One call for the team | Predictable cost | Voices are less distinct than one call each |
| PR-based adoption | Owner's usual control, history | An extra step after approval |
| Code allow-list on suggestions | Model cannot widen a teammate | Some good suggestions may be dropped |

## SOLID

- Single responsibility: `retroFacts` (numbers), `RetroWriter` (model), `checkClaims` and `validateSuggestion`
  (guards), `RetroClock` (when), repositories (storage).
- Open/closed: a new measure adds a field to `RetroRow` and its prompt line; the guards stay.
- Dependency inversion: the writer takes a `ModelClient` and the budget as interfaces; tests pass fakes and a
  seeded clock. Life-simulation randomness (café seating) takes an injected seeded generator.

## Security

- The only model input is names, counts and the teammate's own instruction text; a test asserts the request
  body against that allow-list (no titles, no messages, no add-ons, no project instructions file).
- The model's output is untrusted: strict schema, length limits, text rendered as plain text (no HTML),
  never executed, never written to disk by the office.
- Approval gates fail closed: no answer means no change. The key stays in the existing separate API key's
  environment file; nothing new is stored in the repo.
- Rate: at most one call per week per computer; the `PK(week)` and the ledger stop loops.

## Open questions

- Fun budget is per computer today (local ledger), so on two computers each could hold its own retrospective for
  the same week. Recommended: only the computer that has the API key writes notes; others show the summary.
