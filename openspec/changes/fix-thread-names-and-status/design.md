# Design

## Causes found in the code

1. **Untitled:** `loneRow` in `apps/web/src/office-model/thread-panel.ts` uses `thread.title ?? "Untitled thread"`; the
   reporter sends only `workKind` and `feature` parsed from the branch, never the whole branch, so a branch such as
   `claude/project-thread-xxxx` (no known kind) reaches the office as nothing.
2. **Working · Thinking:** `liveness()` shows "Working" for any `thinking` state. A turn only ends when the Stop note
   arrives (`engine.ts`, `replied`); in cloud threads that note can be lost (see `cloud-status-real-time`). Unconfirmed
   for this one row until we see the thread's notes; the fix does not depend on the Stop note.
3. **Unstarted bars:** `featureRow` calls `stepsOf(stages, betweenFor === undefined ? current : undefined, ...)`. When a row
   waits for the next role `current` is dropped, so `at = -1` and every step becomes "todo" even when steps were seen.
   Separately, the phase itself is only known from live sessions that carry the feature; a Build thread that does not
   name the feature is invisible, which is what `read-pr-state-for-phases` is for.
4. **Project chat:** a seated session with no role gets `roleMissing` in `seatedSessionsFrom`; nothing tells chat
   sessions apart.

## Changes

- Add soft fact `branch` (regex `^[A-Za-z0-9._/-]{1,80}$`) and `sessionKind: "chat"` to the event schema allow-list
  (`SOFT_FACTS`), reporter fills `branch` from `branchFor`, and `sessionKind` from the cloud start code of the project
  chat (`startedFrom`) or a fixed marker in the project chat's hook settings. To check on a real chat note first.
- Title order in one pure function `rowTitle({name, feature, branch})`, used by `featureRow`, `loneRow` and `lineRows`.
- Reply/decision-card detection: map the tool names of the reply and decision card tools to states `replied`/`blocked`
  in the hook mapping table (data, not branches); a new prompt resets.
- `stepsOf`: pass `current` always plus `waitingFor`; steps up to and including `current` are done when waiting.
- `seatedSessionsFrom`: skip `roleMissing` for `sessionKind === "chat"`; the panel renders a quiet "Project chat" row.

## Open questions

- Which field reliably identifies the project chat? Check a real chat note before building.
