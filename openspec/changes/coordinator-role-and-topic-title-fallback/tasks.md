## 1. Coordinator role alias and delegation flag (core, test first)

- [x] 1.1 Write failing tests in `packages/core/src/work/thread-role.test.ts` verifying `"coordinator"` (title tag and `Role:` key) maps to `{ skill: "generalist" }` identically to `"generalist"`.
- [x] 1.2 Add `["coordinator", { skill: "generalist" }]` to `ROLE_TAGS` in `packages/core/src/work/thread-role.ts`.
- [x] 1.3 Write failing tests in `packages/core/src/state/` verifying that a session without `role` or `sessionKind: "chat"` that emits `subagent_started` sets `delegated: true` (sticky after `subagent_finished`) and does NOT get `roleMissing: true` — tested identically across Claude, Codex, and Antigravity events. Also verify an ordinary unlabelled session that never delegates still gets `roleMissing: true`.
- [x] 1.4 Implement sticky `delegated?: true` in `packages/core/src/state/engine.ts` and skip `roleMissing` when `raw.delegated === true` in `packages/core/src/state/derive-agent-states.ts`.

## 2. Opt-in sanitized topic title fallback (core + web, test first)

- [x] 2.1 Check `packages/core/src/work/features.ts` so `topic` (when present) is passed through on thread/lone rows, with a failing-then-passing unit test.
- [x] 2.2 Write failing tests in `apps/web/src/office-model/thread-panel.test.ts` verifying title fallback order: explicit `sessionName` wins over `topic`; when `sessionName` is absent and opted-in `topic` is present, row displays `topic` with no `Needs fixing: no title`; when both are absent (`shareTopic` off), existing `Needs fixing: no title` behavior is preserved.
- [x] 2.3 Implement sanitized `topic` title fallback in `apps/web/src/office-model/thread-panel.ts`.

## 3. Verification

- [x] 3.1 Add a combined test verifying a delegating coordinator with no explicit title/role and an opted-in sanitized `topic` renders cleanly with no `Needs fixing: no title and no role` warning.
- [x] 3.2 Verify zero tool-specific branches were added; run `npm test`, `npm run typecheck`, and `npm run spec:validate`.
