# Design: Projects page polish, grouped features, and hiding stale projects

## Context

We verified all four issues directly in the codebase:

1. **Dark-mode chips (`apps/web/src/styles.css:2337-2388`):** `.step`, `.step.done`, `.step.now`,
   `.step.ready`, `.waitfor`, and `.readyfor` hardcode light-mode backgrounds (`#fff`, `#eef3ef`, `#fdece4`,
   `#e6f2ea`) and dark ink colors (`#2f4f3a`, `#1d4f9a`, `#2f6f4f`, `#b23c0c`) with no
   `@media (prefers-color-scheme: dark)` overrides.
2. **Grouped repos & missing features (`apps/web/src/panels/ProjectsTab.tsx:161-174` & line `294`):**
   - `ShowUnder` renders `Also shown here: ${project.alsoShown.join(", ")}` followed by a separate row of
     `[Undo] [Undo]` buttons.
   - Line 294 filters `features.filter((f) => f.project === project.key)` instead of
     `features.filter((f) => shownUnder(f.project, aliases) === project.key)`, so features belonging to
     grouped child repos disappear from the parent card.
3. **Hidden projects (`apps/server/src/project-names/project-names.ts`, `apps/server/src/http/live-window.ts`):**
   - `ProjectNameSettings` currently manages `names` (`projectNames`) and `shownUnder` (`projectAliases`),
     persisted in SQLite and broadcast via `project_names_changed` / `project_aliases_changed`. There is no
     hidden-projects list yet.
4. **Raw extra-teammate ID (`apps/web/src/office-model/names.ts:28-30` & `features.ts:7-11`):**
   - `nameFor(rows, step.teammate)` calls `nameOrId(rows.find(...), agentId)`. When an extra teammate (such
     as `extra:nova`) has left the live roster, `nameOrId` returns the raw string `"extra:nova"`, rendering
     `Review: extra:nova working`.

## Goals / Non-Goals

- **Goal:** Fix all four Projects tab issues with minimal, surgical changes matching existing repo patterns.
- **Goal:** Keep hiding strictly reversible (never delete events) and live-synced across all office windows.
- **Non-goal:** Multi-level project grouping, changing agent reporting, or redesigning unrelated tabs.

## Decisions

### 1. Theme-aware chip & pill tokens (`apps/web/src/styles.css`)

Define CSS custom properties under `:root` (light defaults matching today's palette) and override them inside
the existing `@media (prefers-color-scheme: dark)` block (`styles.css:62+`):
- `--step-bg`, `--step-done-bg`, `--step-done-fg`, `--step-now-border`, `--step-now-fg`,
  `--step-ready-border`, `--step-ready-fg`
- `--waitfor-bg`, `--waitfor-fg`, `--readyfor-bg`, `--readyfor-fg`

Check contrast in `apps/web/src/contrast.test.ts` (add dark-mode assertions for the new tokens).

### 2. Paired per-repo Undo pills & aggregated features (`apps/web/src/panels/ProjectsTab.tsx`)

- In `ShowUnder`, replace the comma-joined text + trailing Undo buttons with a flex list of paired pills:
  each item renders `<span className="also-item"><span>{key}</span><button aria-label="Undo showing {key} here">Undo</button></span>`
  so every button sits directly beside the repository it ungroups.
- In `ProjectsTab`, change line 294 from:
  ```tsx
  features.filter((f) => f.project === project.key)
  ```
  to:
  ```tsx
  features.filter((f) => shownUnder(f.project, aliases) === project.key)
  ```
  (using `shownUnder` from `@parks-and-recs/core`, which `projectsView` already imports and uses for agents
  and `lastNoteAt`!).
- On `FeatureList`, when `feature.project !== parentKey`, show a subtle source tag (e.g.
  `<span className="quiet">{feature.project}</span>`) so the owner sees which grouped repo owns the feature.

### 3. Reversible hidden-projects list (`ProjectNameSettings` + `live-window.ts` + `office-store.ts`)

Follow the exact same pattern already used for `projectNames` and `projectAliases`:
- **Storage (`apps/server/src/project-names/sqlite-project-name-book.ts` or existing book):** Add optional
  `loadHidden?(): readonly string[]` and `saveHidden?(project: string, hidden: boolean): void` backed by a
  tiny `hidden_projects` table (or column/flag in the existing project-names SQLite DB). No events are ever
  deleted or modified.
- **Settings (`apps/server/src/project-names/project-names.ts`):** Add `hidden(): readonly string[]` and
  `setHidden(project: string, hidden: boolean): HideResult` on `ProjectNameSettings`, publishing
  `{ kind: "project_hidden_changed", hidden: readonly string[] }` on the bus.
- **WebSocket (`apps/server/src/http/live-window.ts`):**
  - Include `projectHidden: deps.projectNames.hidden()` in the initial `snapshot`.
  - Forward `project_hidden_changed` as `{ type: "project_hidden", hidden }`.
  - Parse client message `{ type: "project_hide", project: string, hidden: boolean }` (validated strictly,
    same pattern as `parseRenameMessage` / `parseShowUnderMessage`).
- **Web store & UI (`apps/web/src/store/office-store.ts`, `ProjectsTab.tsx`):**
  - Store `projectHidden: readonly string[]`.
  - Filter hidden projects out of the main `ul.projects` grid; render them inside a collapsed
    `<details className="hidden-projects"><summary>Hidden projects (N)</summary>...</details>` section at
    the bottom, each with an **Unhide** button.
  - Add a **Hide** button on each visible project card (`aria-label="Hide {project.name}"`).

### 4. Friendly display name for departed `extra:*` IDs (`apps/web/src/office-model/names.ts`)

In `nameOrId(row, agentId)`:
- If `row !== undefined`, return `nameOf(row)` (unchanged).
- If `row === undefined` and `agentId.startsWith("extra:")`, take the suffix after `"extra:"`, strip any
  empty value fallback, replace hyphens/underscores with spaces if any, and capitalize the first letter (e.g.
  `"extra:nova"` -> `"Nova"`).
- Otherwise return `agentId` as before.

Because `nameFor` in `apps/web/src/office-model/features.ts` already delegates to `nameOrId`, fixing it in
one place fixes `StepChip`, `featureAsks`, `readyWords`, and every other consumer automatically.

### How this follows SOLID

- **Single Responsibility:** Theme tokens live in `styles.css`; display-name fallback lives in `names.ts`;
  reversible hidden-project persistence lives in `ProjectNameSettings` alongside `names` and `aliases`.
- **Open/Closed & Reuse:** Reuses `shownUnder` from `@parks-and-recs/core` and mirrors the existing
  `projectNames` / `projectAliases` WebSocket sync contract verbatim.

## Security & Privacy

- `project_hide` validates the project key against known projects (`unknown-project` refused) and accepts
  only a boolean `hidden` value — no arbitrary strings stored.
- Hiding never deletes historical events or alters agent reports.

## Risks & Migration

- **Risk:** A user hides a project and forgets it is hidden. Mitigated by showing the count inside the
  collapsed **Hidden projects (N)** summary at the bottom of the Projects tab.
- **Migration:** Additive table/flag for hidden projects; defaults to empty list `[]`.
