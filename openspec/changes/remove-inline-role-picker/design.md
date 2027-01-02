# Design: Remove inline role picker from thread cards

## Context

We inspected every caller of `onChooseRole` and `RolePicker`:

- `apps/web/src/panels/ThreadsPanel.tsx` (lines 271–273 and 357–390) renders the inline `<RolePicker>` button
  group (`Choose a role` + pill buttons) whenever `row.roleMissing === true && props.onChooseRole !== undefined && row.sessionId !== undefined`.
- `apps/web/src/panels/QueueRows.tsx` (lines 42–50) renders the `<select aria-label="Choose a role">` dropdown
  (`Choose a role…`) inside `BoardTab` → `TeammatesView` → `NoRoleRow`.
- `apps/web/src/App.tsx` passes the same `onChooseRole` callback to both `ThreadsPanel` and `BoardTab`, backed
  by the WebSocket `choose_role` handler on the server.

## Decisions

### 1. Remove only `RolePicker` from `ThreadsPanel.tsx`

- Remove the `<RolePicker ... />` render site (lines 271–273) and the `RolePicker` component (lines 357–390)
  from `apps/web/src/panels/ThreadsPanel.tsx`.
- Remove the `onChooseRole` prop from `ThreadsPanel` (and stop passing it from `App.tsx` to `ThreadsPanel`)
  if nothing else in `ThreadsPanel` reads it.
- Keep `Needs fixing: no role` (computed by `thread-panel.ts` `titleAndFixing(...)`) completely untouched.
- Remove any now-unused `.role-pick` / `.role-buttons` / `.role-chose` CSS rules only if nothing else uses
  them.

### 2. Keep `QueueRows.tsx` and server `choose_role` intact (minimal scope)

- `QueueRows.tsx` (`Choose a role…` dropdown in `BoardTab` / `TeammatesView`) is intentionally left untouched.
- Because `QueueRows.tsx` still uses `onChooseRole` and the server/WebSocket `choose_role` handler, leaving
  the server side intact keeps this change tiny, reversible, and strictly scoped to the Threads panel.

### 3. Tests to update

- `apps/web/src/panels/threads-panel.test.tsx` (lines ~445–555): update the `RolePicker` tests to assert that
  an unlabelled thread card still shows `Needs fixing: no role` and renders **no** `Choose a role` button group.
- `apps/web/e2e/role-choice.spec.ts`: keep the `QueueRows` test passing; update the second test (`in the
  Threads panel a thread with no role is a slate dashed row with the role buttons always visible`) to assert
  that the warning row is shown with no inline role buttons.

## Security & Migration

- No new inputs, routes, or storage changes. Pure UI simplification with zero migration.
