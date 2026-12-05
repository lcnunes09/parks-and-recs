# Design

## Context

- `HOOK_TO_EVENT` maps both `Stop` (end of a turn) and `SessionEnd` to `session_finished`, which the state
  table turns into `done` and then `idle` after 60 s. That is why a reply looks like "free".
- The hooks reference (checked 2026-12-04) gives `SessionStart` an optional `model` (for example
  `"claude-opus-5"`) and `session_title` (only when the session has a custom name). Hook processes inherit
  Claude Code's environment: `CLAUDE_CODE_REMOTE=true` in cloud sessions, `CLAUDE_CODE_BRIDGE_SESSION_ID` while
  Remote Control is connected, and `CLAUDE_CODE_ENTRYPOINT` (for example `cli`, `claude-desktop`,
  `claude-vscode`). Task 1.1 re-checks these names; any that are missing simply leave "where" unknown.
- **Re-checked 2026-12-05 (task 1.1)** against https://code.claude.com/docs/en/hooks and
  https://code.claude.com/docs/en/env-vars: `model` and `session_title` on `SessionStart` are as above (and
  `UserPromptSubmit` also gets `session_title`). `CLAUDE_CODE_REMOTE` and `CLAUDE_CODE_BRIDGE_SESSION_ID` are
  documented. `CLAUDE_CODE_ENTRYPOINT` is **not** documented, so the reporter reads it best-effort only:
  terminal, desktop and editor may be missing or change without notice, and are then left out. Cloud and
  Remote Control rest on documented variables. No variable gives a hook the model or the session name.
- `UserPromptSubmit` has `prompt`. The event schema already has an optional one-line `label` (80 characters,
  secret-checked), used as the status line.
- The harness change adds `permissionMode` and `helper` to the same schema.

## Decisions

### 1. A new note kind, `reply_ready`, for `Stop`

`HOOK_TO_EVENT.Stop` becomes `reply_ready`; `SessionEnd` stays `session_finished`. A new work state `replied`
sits in the state table (group `for-you`, word "Replied", colour teal), entered on `reply_ready`, left on the
next `prompt_received` (thinking), on `session_finished` (done) or on going quiet after 8 hours (idle).
`Notification` with an idle prompt keeps meaning needs-attention, as today.

*Why a new group?* `STATUS` groups drive the tray, the tag colour and the light. One new row (`for-you`) keeps
every view in step (Open/Closed), and Needs you stays only for blocked agents.

### 2. Session facts on notes

`agentEventSchema` gains soft facts (bad values are dropped, as with `permissionMode`):

| Field | From | Rule |
| --- | --- | --- |
| `model` | `SessionStart.model` | id pattern `^[a-z0-9][a-z0-9.-]{0,63}$` |
| `runsIn` | env vars above | enum `terminal`, `desktop`, `editor`, `cloud`, `remote-control` |
| `sessionName` | `SessionStart.session_title` | the label rules (one line, 80 chars, no secrets) |
| `topic` | first 60 characters of `UserPromptSubmit.prompt` | label rules; only when `OFFICE_SHARE_TOPIC=1` in the hooks' `.env` |

Display state keeps the latest of each per session. A table `MODEL_WORDS` turns ids into words
("claude-opus-5" → "Opus 5", "claude-fable-5-2" → "Fable 5.2"), with the raw id as a fallback.

### 3. The page

- `STATUS.replied` gives the tag "Replied" and the teal dot.
- `ForYou` panel: same component shape as `NeedsYou`, listing replied agents with project, where and since,
  with a "Got it" button. "Got it" stores `{agentId, sessionId, at}` in `localStorage` under
  `parks-and-recs.seen`, through a small store like `CeoLookStore` (blocked storage falls back to memory).
- Card rows: "Model", "Runs in", "Session", "Topic" (only when present).

## Risks / Trade-offs

- **The topic is your words.** Off by default, cut to 60 characters, secret-checked, never logged, and only
  kept in the latest-state view, not the event log's history.
- **Env var names can change.** One table maps them; unknown means "where" is left out.
- **Model only at start.** Stated on the card as "started on …".
