# Design: Sonnet 5.5 for everyone, your OK for Opus or Fable

## Context

- The office already receives the model a session started on (`model` is on the reporter's allow-list,
  `packages/core/src/events/agent-event-schema.ts`) and shows it on the card (`apps/web/src/office-model/harness.ts`,
  `howItRuns`). With no model it says "Default (set in Claude Code)".
- Agent definitions (`team/agents/*.md`) may name `model:` in their front matter; `frontMatter()` in
  `packages/core/src/team/harness.ts` already reads it. None of them names one today, so helpers inherit the
  parent session's model (Opus in project threads).
- `team/roster.yaml` has no model field. Otto (`kind: scheduled-task-group`) has three `shifts`, each tied to a
  cloud scheduled task whose model lives in Claude's cloud, not in this repo.
- "Answer from the office" already exists: a `PermissionRequest` hook (`packages/hooks/src/answer-hook.ts`) opens
  a question in the server's in-memory `QuestionDesk`, waits for Approve/Deny and fails closed by printing
  nothing. We reuse that path.
- Found on 2026-12-06: Otto's "Calendly email watch" and "Promo filter daily report" run on `claude-fable-5-2`;
  "Promo sender filter" on `claude-haiku-5-5`; project threads are configured for `claude-opus-5-5`.

## Goals / Non-Goals

**Goals:** one source of truth for "which model may each agent use"; a fail-closed gate at the one point a hook
can see a model choice before it happens (starting a helper); a visible alert for every other case.

**Non-Goals:** changing models in cloud scheduled tasks or claude.ai project settings; killing sessions; per-model
cost accounting.

## Decisions

### 1. One small policy module in `core` (Single Responsibility, Open/Closed)

`packages/core/src/models/model-policy.ts`, pure functions, no I/O:

```ts
type ModelTier = "allowed" | "needs-ok";
modelFamily(id: string): { family: "sonnet" | "haiku" | "opus" | "fable" | "unknown"; version?: string };
tierOf(id: string): ModelTier;                // sonnet/haiku → allowed; opus/fable/unknown → needs-ok
modelWords(id: string): string;               // "claude-fable-5-2" → "Fable 5.2", alias "sonnet" → "Sonnet"
verdict(input: { agentId; model; approvals }): { ok: true; source: "rule" | "approval"; approvedOn?: string }
                                             | { ok: false; reason: "not-approved" };
```

Families are matched by name, not by a list of exact ids, so Sonnet 6 or a new Opus needs no code change
(Open/Closed). Unknown names fail closed (`needs-ok`). The tiers live in one constant so the "Haiku is allowed"
sign-off is a one-line change. Server, hooks and page all call this module, so the rule cannot drift between
them (no duplication).

### 2. Roster: a team default and per-agent / per-shift `model`

```yaml
version: 1
defaults:
  model: claude-sonnet-5-5
agents:
  - id: builder
    # no model: uses defaults.model
  - id: inbox-manager
    shifts:
      - { name: Calendly check, task: Calendly email watch, model: claude-sonnet-5-5 }
```

`parseRoster` validates every model against the existing `MODEL_NAME` pattern and throws with the line's agent
id when it is not a plain name. `effectiveModel(agent, shift?)` returns `{ model, source: "default" | "agent" }`.
The shift models record what each scheduled task is *set to*; they are what the office compares, because cloud
runs may not report.

### 3. Make new work start on Sonnet 5.5 (inside this repo only)

- Each `team/agents/*.md` gets `model: claude-sonnet-5-5` in its front matter. A test reads the roster and every
  definition and fails if they disagree, so the roster stays the source of truth.
- `.claude/settings.json` (and the cloud copy written by `cloud-hooks.ts`) gets `"model": "claude-sonnet-5-5"`.
  This is the sign-off point in the proposal: Claude Code then starts sessions in this project on Sonnet 5.5;
  `/model` still works and is caught by the alert (decision 5).

### 4. The gate: a `PreToolUse` hook on the Agent tool (fail closed)

New `packages/hooks/src/model-gate.ts`, registered for `PreToolUse` with matcher `Agent|Task` (both names have
been used for the helper tool). It reads only `tool_input.model` and `tool_input.subagent_type` from stdin; the
prompt is never read into memory beyond JSON parsing and never sent.

1. Work out the helper's model: `tool_input.model`, else the definition's `model:`, else the parent session's
   model from the SessionStart note (asked from the office), else "unknown".
2. If `tierOf(model)` is `allowed`, print nothing (Claude Code carries on).
3. Ask the office `GET /api/model-approvals?agent=&model=&session=&project=` (OFFICE_TOKEN, localhost). A
   matching approval in any of the three scopes → print nothing. A thread or project approval matches only when
   the session id or project id is known and equal; if the hook cannot tell the session or project, only an agent
   approval can match, so the answer falls to "ask" (fail closed, as everywhere in the gate). The approval is
   never read from anything the thread wrote.
4. Otherwise open a model question on the existing `QuestionDesk` (new kind `model`, tool text "use Opus 5.5 for
   a helper") and wait, like `answer-hook.ts`.
   - Allow once → print nothing and store nothing. Allow for this thread → print nothing and store a `thread`
     approval keyed by the session id. (The question's buttons are "Allow this helper once", "Allow <model> for
     this thread" and "Don't start it"; "Always for <name>" is retired from the question, and existing agent
     approvals keep working.)
   - Don't start it → print `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",
     "permissionDecisionReason":"The owner has not approved <model> for <agent>."}}`.
   - Office closed, `OFFICE_ANSWERS` off, timeout, odd reply, any error → print
     `permissionDecision: "ask"`, so Claude Code shows its own prompt. That is the project's fail-closed meaning,
     and unlike "nothing" it cannot let the helper through silently.

Alternative considered: deny outright when the office is closed. Rejected: it would block you on a computer with
no office running; "ask" keeps you in control without a dead end.

### 5. Notes: derived, not stored

`model-alerts.ts` in the server projection derives notes from (a) the latest model each live session reported
and (b) each agent's and shift's roster model, run through `verdict()`. Nothing is stored: when the next report
says Sonnet 5.5, the thread ends or is archived, the note disappears by itself. Each note has `{ agentId, model,
where: "session" | "roster" | "shift", runs: "local" | "cloud" | "task" | "other", sessionId?, shiftName? }`.
The page joins a note to the thread row of the same teammate (the join the Threads panel already does) to get the
title, project, pull request and thread link; `runs` picks the help text. A thread with no title reads "Untitled
session".

**Corrected on the page (found in the shipped build).** The earlier build put model alerts into the Needs you
queue (`needsYouQueue` in `office-model/needs-you-alert.ts`, the count in `App.tsx`, and the `data-waiting` mark on
`ModelNeeds`). Notes now leave that queue: they are kept out of the count, the lantern, the N key and the tab
title. Only the helper question (a real `QuestionDesk` item) stays in it. Notes render in their own "Models"
group (`ModelNotes`), above the project groups, slate-coloured with the same tokens as the Connections card,
with a dashed slate chip on the row. No red token is used anywhere in the model flow. "Keep the rule" (local
React state that only hid two buttons and printed `whereToChange`) is deleted with its tests; `whereToChange`
becomes the always-visible help text. Two notes render whole, the rest behind "Show N more", and the help folds
after the first note.

**Help text and Copy.** The help line is built from `runs`. Copy writes only two fixed strings, `/model` and
"Please switch this thread to Sonnet 5.5.", via the clipboard API; neither is ever built from thread text. The
office has no channel to message a thread and none is added here. Cloud threads have a model-switch tool of their
own, but the office cannot know whether a given thread can use it, so the help says "works only if the thread can
switch itself".

### 6. Standing approvals: a small SQLite table with a scope

`model_approvals(scope TEXT, scope_key TEXT, model_family TEXT, model_version TEXT, approved_at TEXT, ends_at
TEXT NULL, PRIMARY KEY (scope, scope_key, model_family, model_version))` in the office's existing database, where
`scope` is `thread` (key: session id, with the thread's end time written to `ends_at` when it ends or is
archived), `project` (key: project id) or `agent` (key: agent id; used for shifts, the roster and the earlier
"Always for" approvals, which migrate to `scope = 'agent'` unchanged). Endpoints (localhost + OFFICE_TOKEN, like
the rest): `GET /api/model-approvals`, `POST` (from a button press only: a model question answer or a note
button, carrying the scope), `DELETE /api/model-approvals/:scope/:key/:model` (the Remove button). An approval is
for one version ("Opus 5.5"), so a new, pricier version asks again. Thread approvals are removed by the
projection when their thread ends. Approvals are per computer for now (one-office will share them later).

### 7. Page

- `model-words.ts` in `apps/web/src/office-model` wraps `modelWords` and the chip state
  (`ok | approved | not-approved | unknown`). `howItRuns` replaces `DEFAULT_MODEL` with
  "Sonnet 5.5 (team default)" and adds the source.
- Team row chip, card line, Control tower "Not approved" column + approvals list, Tokens tab model
  column and the "Fun lines: Haiku 5.5" note. The prototype (v6) gets these first, made as the UX designer; the
  build PR includes the design-check screenshots. The calm note group, its buttons and help follow the drawing in
  section 18 of the Team Area Threads design page.
- Colour is never the only signal: every chip has words ("Opus 5.5 · not approved"), and none uses red.

## Security

- No new data leaves Claude Code: the gate sends agent id, model name and session id, all already allow-listed.
  It never sends the helper's prompt.
- Server endpoints keep localhost binding and the OFFICE_TOKEN check. Approvals are created only from a button
  press (a question answer or a note button), so a stray request cannot grant itself a model without the token.
- The copied help strings are two fixed constants, so nothing a thread says can reach your clipboard or be
  sent anywhere. The office adds no way to message or control a session.
- Model names are validated with the existing pattern before storing or showing them.
- The gate fails closed to Claude Code's own prompt on every error path, and its tests cover each path.

## Risks / Trade-offs

- [A session switched with `/model` is only seen afterwards] → The note shows it within one report; hooks offer no
  earlier point. Stated in the proposal.
- [A thread approval needs the thread's end] → The projection already learns when a session ends or is archived;
  until then the approval stays, which is the safe side (it never outlives its row by being forgotten, only by
  one report).
- [Cloud scheduled tasks don't report their model] → The roster's shift models stand in; a test compares them with
  nothing outside the repo, so keeping them true is a manual step noted in `team/README.md`.
- [`.claude/settings.json` model overrides your personal default in this project] → That is the point, and it is a
  sign-off item; one line to undo.
- [Hook input field names may change] → The gate reads two fields defensively; anything missing means "unknown",
  which asks.

## Migration Plan

1. Roster gets `defaults.model`; existing rosters without it keep working (default is Sonnet 5.5 in code too).
2. Definitions and settings get the model line in the same PR as the consistency test.
3. Rollback: remove the settings model line and the PreToolUse entry; the office keeps showing models as today.
