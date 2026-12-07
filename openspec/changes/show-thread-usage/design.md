# Design

## Context

See proposal.md for why. Today:

- Every activity note already carries `sessionId`, `sessionName` (from Claude Code's `session_title`) and, after a
  turn, cumulative `usage` per (session, part, model). `WorkTally` (packages/core/src/tokens/work-tally.ts) turns
  those odometer readings into differences and adds them up per day → agent → model.
- The plan meter (`plan-reading.ts`, `status-line.ts`) takes `rate_limits.five_hour` / `seven_day` from the
  status line JSON, sent with `POST /plan`. Claude Code's status line JSON has no model-scoped weekly bucket today
  (open feature requests on anthropics/claude-code ask for it).
- Cloud threads run Claude Code without a status line, so they never send a plan reading.

## Goals / Non-Goals

**Goals:** a per-thread tally from existing notes; source and "cloud-only" wording on the plan meter; a Fable row
that reads an optional field and otherwise says it is not reported.

**Non-Goals:** calling `api.anthropic.com/api/oauth/usage` or any undocumented endpoint; reading
`~/.claude/.credentials.json`; OpenTelemetry export; changing the hook payload.

## Decisions

1. **Extend `WorkTally`, do not add a second replay.** The tally already has the difference logic; it records a
   second index, day → session → total, keyed by `sessionId`, with the latest `sessionName` and `agentId`. One
   class still owns "turn odometer readings into counts" (single responsibility); the view gains a
   `threads(today, period)` method (open for extension, no change to existing callers). Alternative: a separate
   `ThreadTally` replaying the same events. Rejected: it would duplicate the difference code.
2. **Helpers count for their parent session.** The per-thread index uses `sessionId` regardless of `usage.part`,
   unlike the per-agent index, which credits a roster helper. This matches the app's thread view.
3. **Share uses the same period total** (sum over all sessions in the period), rounded half up; shares may not add
   to exactly 100%, as in the app.
4. **Plan reading source.** `POST /plan` readings come only from the status line, so the source label is fixed
   ("From your terminal"). "Cloud-only" is derived: no plan reading since the window's last `resets_at` AND at least
   one cloud-origin note in that window.
5. **Fable row.** The status line parser accepts an optional model-scoped weekly bucket if Claude Code adds one
   (shape to be confirmed when it ships; parser ignores unknown keys today). Until then the row renders the "not
   reported" state. No guessing from token counts.

## Security

No new inputs, endpoints or secrets. Session titles are already sent and shown elsewhere; they stay escaped as
text in the UI. Explicitly rejected: anything that reads Claude Code's OAuth credentials, because the office must
never hold the owner's login.

## Risks / Trade-offs

- [Office numbers differ from the app's] → the Tokens tab says "from the sessions that report to the office, since
  7 Dec 2026"; docs explain why.
- [Many short sessions make a long list] → six rows plus "Show all".
- [Claude Code adds the Fable bucket with an unexpected shape] → the row stays "not reported" until a small parser
  follow-up; nothing breaks.
