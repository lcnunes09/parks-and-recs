# Design: Uniform coordinator role and opted-in topic title fallback

## Context

This design keeps every change tool-agnostic, minimal, and fork-safe. We inspected the current code:

- `packages/core/src/work/thread-role.ts`: `ROLE_TAGS` is a closed data map containing `"generalist"` ->
  `{ skill: "generalist" }`, but not `"coordinator"`.
- `packages/core/src/state/engine.ts`: `helpersAfter(...)` already handles `subagent_started` and
  `subagent_finished`, and `factsAfter(...)` already stores `chat` (sticky boolean) and `topic` (from
  `event.topic`, populated only when `shareTopic === true`). It does not yet record whether the session has
  ever delegated to a subagent.
- `packages/core/src/state/derive-agent-states.ts`: line 325 already skips `raw.chat === true`; line 344
  sets `roleMissing: true` whenever `seat !== undefined && raw.role === undefined`.
- `packages/hooks/src/to-event.ts`: `topicOf(prompt)` already sanitizes the prompt into a single line capped
  at 60 characters and runs only when `context.shareTopic === true` (off by default).
- `apps/web/src/office-model/doing-now.ts`: already displays `agent.topic`, whereas
  `apps/web/src/office-model/thread-panel.ts` does not consider `topic` when computing `titleAndFixing(...)`.

## Goals / Non-Goals

- **Goal:** One uniform contract for Claude, Codex, and Antigravity — zero tool-specific branches.
- **Goal:** Eliminate false `Needs fixing: no title and no role` warnings on top-level coordinator chats
  while preserving `Needs fixing` on genuinely unlabelled worker threads.
- **Goal:** Privacy-safe fallback: reuse the existing opt-in `shareTopic` / `topicOf(prompt)` pipeline;
  never send raw prompts by default.
- **Non-goal:** Modifying hook permission checks, changing `shareTopic` defaults, or altering `sessionKind: "chat"`
  behavior.

## Decisions

### 1. Coordinator role alias in `ROLE_TAGS`

Add one entry to the closed data map in `packages/core/src/work/thread-role.ts`:

```ts
["coordinator", { skill: "generalist" }],
```

Because `roleKeyOfTag`, `roleOfTitle`, and `roleOfKey` all read `ROLE_TAGS`, `"Coordinator: ..."`,
`Role: Coordinator`, and `role: "coordinator"` work identically across Claude, Codex, and Antigravity with
no new branches.

### 2. Sticky `delegated` flag on `SessionState`

In `packages/core/src/state/engine.ts`:
- Add `readonly delegated?: true;` to `SessionState`.
- In `factsAfter(...)`: `const delegated = previous?.delegated === true || event.type === "subagent_started";`
  (mirrors the existing sticky `chat` flag on line 153).

In `packages/core/src/state/derive-agent-states.ts`:
- Line 344 becomes:
  `...(seat !== undefined && raw.role === undefined && raw.delegated !== true ? { roleMissing: true as const } : {})`
- Carry `topic` through to the thread row model (`features.ts` / `AgentState` already includes `topic` when
  present; verify `ThreadState` / `LoneRow` in `packages/core/src/work/features.ts` passes `topic` through
  when present).

Trade-off: A brand-new coordinator chat that hasn't delegated *yet* and has no `Role: Coordinator` /
`Role: Generalist` label or `sessionKind: "chat"` will still briefly show `roleMissing` until its first
`subagent_started` event. That avoids hiding genuine unlabelled worker threads while automatically clearing
the warning as soon as delegation begins.

### 3. Opt-in sanitized `topic` fallback in `thread-panel.ts`

In `apps/web/src/office-model/thread-panel.ts`:
- Title resolution order becomes:
  1. Explicit `title` (`sessionName`, stripped of role tag)
  2. Sanitized `topic` (only present if user opted into `shareTopic` in `office.env`, already capped to
     60 chars, one line, secret-checked by the existing event schema)
  3. Stand-in role/feature title (when role is known)
  4. `Needs fixing: ...`
- When `topic` is used as the fallback title, `titleMissing` is not set (so no `Needs fixing: no title`
  warning appears).
- When `topic` is `undefined` (default when `shareTopic` is off), behavior is 100% unchanged.

### How this follows SOLID

- **Open/Closed:** `"coordinator"` is one row in `ROLE_TAGS`, not a new `if` branch.
- **Single Responsibility:** `to-event.ts` continues to own opt-in `topicOf` sanitization; `engine.ts` owns
  sticky session facts (`delegated`, `topic`); `derive-agent-states.ts` owns `roleMissing`; `thread-panel.ts`
  owns display title priority.
- **Zero tool coupling:** Neither `packages/core` nor `apps/web` checks which tool produced the event.

## Security & Privacy

- `shareTopic` remains **off by default** (`false` when unset in `office.env`).
- Raw prompt text is never transmitted by default.
- Any `topic` that does arrive passes the existing `topicOf` sanitization (single line, max 60 chars) and
  the event schema's `looksLikeSecret` / markup / control-character checks.
- No branch names or session identifiers are used as fallback titles.

## Risks & Migration

- **Fork safety:** Minimal, additive changes to `ROLE_TAGS`, `SessionState`, `derive-agent-states.ts`,
  `features.ts` (if `topic` isn't forwarded on lone rows yet), and `thread-panel.ts`.
- **No migration needed:** Older events without `delegated` or `topic` behave identically to today.
