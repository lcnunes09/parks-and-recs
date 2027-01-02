## 1. Remove inline role picker from Threads panel (test first)

- [x] 1.1 Update tests in `apps/web/src/panels/threads-panel.test.tsx` to assert that a thread with `roleMissing: true` still shows `Needs fixing: no role` and does NOT render the inline `Choose a role` button group.
- [x] 1.2 Remove `<RolePicker>`, `RolePicker` definition, and `onChooseRole` prop from `apps/web/src/panels/ThreadsPanel.tsx` (and stop passing `onChooseRole` to `ThreadsPanel` in `apps/web/src/App.tsx`). Remove unused `ROLE_CHOICES` / CSS only if nothing else references them.
- [x] 1.3 Update `apps/web/e2e/role-choice.spec.ts` so the Threads-panel expectation verifies the warning row stays visible with no inline role buttons, while leaving the `QueueRows.tsx` dropdown test passing unchanged.

## 2. Verification

- [x] 2.1 Confirm `apps/web/src/panels/QueueRows.tsx` and the server/WebSocket `choose_role` handler are untouched.
- [x] 2.2 Run `npm test`, `npm run typecheck`, and `npm run spec:validate`.
