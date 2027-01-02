## 1. Friendly name for departed extra teammates (test first)

- [x] 1.1 Write failing unit tests in `apps/web/src/office-model/names.test.ts` verifying `nameOrId(undefined, "extra:nova")` returns `"Nova"`, handles hyphenated/underscored suffixes cleanly, and leaves normal unknown IDs unchanged.
- [x] 1.2 Update `nameOrId` in `apps/web/src/office-model/names.ts`; verify `stepWords` and `StepChip` render `"Nova"` instead of `"extra:nova"`.

## 2. Dark-mode readability for chips & pills (test first)

- [x] 2.1 Add dark-mode contrast checks for `.step`, `.step.done`, `.step.now`, `.step.ready`, `.waitfor`, and `.readyfor` tokens in `apps/web/src/contrast.test.ts`.
- [x] 2.2 Replace hardcoded light-only colors in `apps/web/src/styles.css` (lines 2337–2388) with CSS custom properties with `@media (prefers-color-scheme: dark)` overrides.

## 3. Grouped repos: paired Undo & aggregated features (test first)

- [x] 3.1 Write failing tests in `apps/web/src/panels/ProjectsShowUnder.test.tsx` verifying:
  - each grouped repo renders its own paired Undo button (never a comma list followed by trailing Undo buttons);
  - clicking Undo next to one repo ungroups only that repo;
  - features from grouped child repos appear inside the parent project card with a source-repo label.
- [x] 3.2 Update `ShowUnder` and `ProjectsTab` in `apps/web/src/panels/ProjectsTab.tsx` to render paired Undo pills and filter features with `shownUnder(f.project, aliases) === project.key`.

## 4. Reversible Hide / Unhide for projects (test first)

- [x] 4.1 Write failing unit tests in `apps/server/src/project-names/` for `ProjectNameSettings.hidden()` and `setHidden(project, hidden)` (persists across reload, refuses unknown projects, emits `project_hidden_changed`).
- [x] 4.2 Implement `hidden()` / `setHidden()` and SQLite persistence alongside `names` and `aliases`.
- [x] 4.3 Write failing tests in `apps/server/src/http/project-names.test.ts` verifying `projectHidden` in the initial WebSocket `snapshot`, `project_hidden` broadcast on change, and `project_hide` client message validation.
- [x] 4.4 Wire `projectHidden`, `project_hidden_changed`, and `project_hide` in `apps/server/src/http/live-window.ts` and `apps/server/src/bus/office-messages.ts`.
- [x] 4.5 Write failing tests and add `Hide` button per project card plus collapsed `Hidden projects (N)` section with `Unhide` buttons in `apps/web/src/store/office-store.ts` and `apps/web/src/panels/ProjectsTab.tsx`.

## 5. Verification

- [x] 5.1 Run `npm test`, `npm run typecheck`, and `npm run spec:validate`.
- [ ] 5.2 Capture light and dark mode screenshots of the Projects tab (showing dark-mode chips, paired Undo pills, aggregated features, friendly extra teammate name, and Hidden projects section) for owner sign-off.
