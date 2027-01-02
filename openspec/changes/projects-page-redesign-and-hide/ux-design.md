# UX Design: Projects page redesign and hide

**Change:** `projects-page-redesign-and-hide`
**Status:** Draft for owner sign-off (before UI implementation)
**Target viewports:** Desktop (`1280px+`), Phone (`390px`)
**Colour schemes:** Light and dark (`prefers-color-scheme`)

This specification redesigns the **Projects** tab
([ProjectsTab.tsx](../../../../apps/web/src/panels/ProjectsTab.tsx)), its feature step chips
([FeatureSteps.tsx](../../../../apps/web/src/panels/FeatureSteps.tsx)), and its styles
([styles.css](../../../../apps/web/src/styles.css)) so every card, chip, linked repo, and teammate name is
legible in both light and dark mode, calm to scan, and easy to tidy.

Core office rule honoured throughout: **words and marks always carry meaning alongside colour**; **orange**
(`--orange`, `--orange-soft`, `--orange-ink`) is reserved strictly for items waiting on the owner.

---

## 1. Readable dark-mode & light-mode step chips (WCAG AA >= 4.5:1)

### Root cause in current `styles.css` (lines 2299–2346)

- `.step` hardcodes `background: #fff;` in both light and dark mode.
- `.step.todo` uses `color: var(--muted)` (`#9fb0a6` in dark mode) on `#fff` — **~2.3:1 contrast** (unreadable).
- `.step.done` (`#eef3ef` / `#2f4f3a`), `.step.now` (`#fff` / `#1d4f9a`), `.step.ready` (`#fff` / `#2f6f4f`),
  `.waitfor` (`#fdece4` / `#b23c0c`), `.readyfor` (`#e6f2ea` / `#2f6f4f`), and `.projects [role="alert"]`
  (`#9a3b00`) all use hardcoded light-theme hex values.

### Replacement semantic tokens

Add these step tokens to `:root` and `@media (prefers-color-scheme: dark)` in `styles.css`, reusing the
office's existing palette where it already meets AA:

| Token | Light mode | Dark mode | Role |
| --- | --- | --- | --- |
| `--step-done-bg` | `#e8f2ea` | `#1f3a2c` | Done pill background (`✓`) |
| `--step-done-ink` | `#1f5c3a` | `#9ce0b8` | Done pill text (~7.1:1 light / ~8.5:1 dark) |
| `--step-done-edge` | `#9fd6a5` | `#3f7a58` | Done pill border |
| `--step-now-bg` | `#e3f0fb` | `#1b2b3b` | Working pill background (`●`) — matches `--cloud-soft` |
| `--step-now-ink` | `#1a4d8f` | `#a9cdf0` | Working pill text (~7.4:1 light / ~8.2:1 dark) |
| `--step-now-edge` | `#6ca4df` | `#4c7cb0` | Working pill border |
| `--step-ready-bg` | `#eef5f0` | `#1d2d25` | Ready pill background (`◌`, dashed) |
| `--step-ready-ink` | `#245c40` | `#8fd1a5` | Ready pill text (~6.9:1 light / ~7.8:1 dark) |
| `--step-ready-edge` | `#2f6f4f` | `#5fa87c` | Ready pill dashed border |
| `--step-todo-bg` | `#f2f4f2` | `#26302b` | Not yet pill background (`–`) |
| `--step-todo-ink` | `#4b5851` | `#b8c7be` | Not yet pill text (~6.6:1 light / ~7.9:1 dark) |
| `--step-todo-edge` | `#c8d3cb` | `#3d4c44` | Not yet pill border |

### Chip & alert mappings

- **`.step.done`** (`✓`): `background: var(--step-done-bg); color: var(--step-done-ink); border-color: var(--step-done-edge);`
- **`.step.now`** (`●`): `background: var(--step-now-bg); color: var(--step-now-ink); border-color: var(--step-now-edge); font-weight: 600;`
- **`.step.ready`** (`◌`): `background: var(--step-ready-bg); color: var(--step-ready-ink); border: 1px dashed var(--step-ready-edge); font-weight: 600;`
- **`.step.todo`** (`–`): `background: var(--step-todo-bg); color: var(--step-todo-ink); border-color: var(--step-todo-edge);`
- **`.waitfor`** (`Waiting for your OK`): `background: var(--ask-tint); color: var(--orange-ink); border: 1px solid color-mix(in srgb, var(--orange) 40%, transparent);`
- **`.readyfor`**: `background: var(--install-green-soft); color: var(--install-green); border: 1px solid var(--install-green-line);`
- **`.projects [role="alert"]`**: `color: var(--low-ink);` (replaces hardcoded `#9a3b00`).

Shape/icon rule stays unchanged (`✓` done, `●` working, `◌` ready, `–` not yet) so colour is never the sole
signal. Minimum font size `0.75rem` (`12px`), padding `2px 9px`, line-height `1.35`, `border-radius: 999px`.

---

## 2. Linked repos section inside parent project cards

### Problem in current `ProjectsTab.tsx` (lines 138–151 & 268)

- `ShowUnder` prints `Also shown here: sonctka-plays-hub, sonctka-plays-promo-site [Undo] [Undo]` —
  ambiguous duplicate buttons where it is unclear which `Undo` belongs to which repo.
- `FeatureList` only filters `f.project === project.key`, hiding features whose events arrived under a linked
  repo name (`project.alsoShown`).

### Redesign: explicit linked repo pills with per-repo `Unlink`

When `project.alsoShown` has entries, render a clean `<section class="linked-repos" aria-label="Linked repositories">`:

- Small muted label: **`Linked repos`** (with count when > 1: `Linked repos (2)`).
- One pill/chip per linked repo (`ul.linked-repo-list`), each displaying:
  - Repo name in `12px` medium text (`sonctka-plays-hub`).
  - Its own inline **`×`** button with clear accessible label `Unlink sonctka-plays-hub from Sonctka Plays`
    and visible text/tooltip **`Unlink`** (on desktop hover or inline text `Unlink` inside the row on mobile
    so touch users never rely on hover).
- Preferred layout: compact pill with explicit text label **`× Unlink`** or **inline `<repo> [Unlink]`** so
  there is zero ambiguity on touch or screen readers.

```text
┌─ Linked repos (2) ───────────────────────────────────────┐
│  [ sonctka-plays-hub  Unlink × ]                         │
│  [ sonctka-plays-promo-site  Unlink × ]                  │
└──────────────────────────────────────────────────────────┘
```

- **No chains** (unchanged rule): a card with linked repos does not show the `Show under…` select.
- Clicking `Unlink ×` calls `onShowUnder(repoKey, "")` directly (no extra modal — easily reversible via
  `Show under…`).

### Aggregated features from linked repos

- A parent card displays features where `f.project === project.key` **OR** `project.alsoShown?.includes(f.project)`.
- When a feature comes from a linked repo (`f.project !== project.key`), show a quiet muted source tag right
  after the feature name:
  `lobby-redesign` `from sonctka-plays-hub` (`.feat-source`, `11px`, `color: var(--muted)`).
- Features belonging directly to the parent key show no source tag (less noise).

---

## 3. Hide / restore project affordance

### Card header action row

Replace the loose inline `Rename` + `Show under…` buttons with a clean, quiet **card header bar**:

- Left: project title (`<h3>`) with optional waiting badge (`2 waiting`) if `project.waiting > 0`.
- Right / subtle row below title: compact secondary controls:
  - **`Rename`**
  - **`Show under…`** (dropdown, only when card holds no linked repos)
  - **`Hide`** (quiet ghost button, `aria-label="Hide <Project name> from Projects"`, styled in `--muted`,
    never red destructive styling because hiding is reversible and deletes zero history).

### Behaviour on pressing `Hide`

1. Immediately removes the card from the main **Projects** grid (and persists via the office's hide state
   once wired by Builder).
2. Shows a polite **undo toast** (`role="status"`, `aria-live="polite"`) pinned at the bottom-center of the
   viewport for 6 seconds:
   **`Hid "scratch"`** + **`[ Undo ]`** button.
   - Pressing **Undo** restores the project to its previous spot in the grid immediately.
   - Auto-dismiss pauses on hover/focus (`prefers-reduced-motion` skips slide animation).
3. Also adds the project to the collapsed **`Hidden projects (N)`** disclosure at the bottom of the page.

### Collapsed "Hidden projects (N)" section

Rendered below the main `.projects` grid **only when `hiddenCount > 0`**:

```text
▸ Hidden projects (2)
```

When expanded (`<details class="hidden-projects">`):

```text
▾ Hidden projects (2)
┌──────────────────────────────────────────────────────────┐
│  Other work                               [ Show again ] │
│  scratch                                  [ Show again ] │
└──────────────────────────────────────────────────────────┘
```

- Uses native `<details>` + `<summary>` for built-in keyboard accessibility (`Enter` / `Space`).
- Each row shows the project name (muted `--ink`), optional last-heard time (`Last work 12 days ago`), and a
  single **`Show again`** button (`aria-label="Show <Project name> in Projects"`).
- Hidden projects stay searchable/known by the office; hiding only declutters the Projects tab.

---

## 4. Friendly teammate names & clean card spacing

### Friendly teammate names (`Nova`, never `extra:nova`)

Current bug in `ProjectsTab.tsx` line 257 & `names.ts` line 28:

```ts
row === undefined ? agent.agentId : nameOf(row)
```

When a hired/extra teammate is missing from `rows` (or referenced by id such as `extra:nova`), the UI prints
`extra:nova` verbatim.

**Design rule:**

- Add a single shared fallback formatter (e.g. `friendlyId(agentId)` in `office-model/names.ts`) used by
  `nameOrId` and `ProjectsTab`:
  - Strip leading `extra:` prefix (and similar namespace prefixes if any).
  - Replace `-` / `_` with spaces and title-case the result: `extra:nova` → **`Nova`**,
    `extra:patch-bot` → **`Patch bot`**.
- Applies identically across:
  - Project card active teammate list (`[AV] Nova · doing`)
  - Waiting line (`"Nova is waiting for your OK"`)
  - Feature step chips (`Build: Nova working`)
  - Feature trail (`Trail` `<details>`)
- Never mutates the underlying `agentId` used for keys, lookups, or API calls.

### Card layout & spacing (Desktop light/dark & Mobile 390px)

```text
Desktop card (min 300px, max ~420px, gap 16px, padding 18px)
┌──────────────────────────────────────────────────────────┐
│  Sonctka Plays                     [Rename] [Hide]       │ ← top border: 5px projectColour
│  [ Show under… ▾ ]                                       │ ← compact controls row
│                                                          │
│  LINKED REPOS (2)                                        │
│  [ sonctka-plays-hub   Unlink × ]                        │
│  [ sonctka-plays-promo-site   Unlink × ]                 │
│                                                          │
│  ● Nova is waiting for your OK                           │ ← orange waiting line (--orange-ink)
│                                                          │
│  TEAM HERE NOW                                           │
│  Last work 4m ago                                        │
│  (AV) Nova   Writing promo copy                          │
│                                                          │
│  FEATURES                                                │
│  lobby-redesign   from sonctka-plays-hub                 │
│  [ Waiting for your OK ]                                 │
│  [ ✓ Spec: Iris done ] [ ● Build: Nova working ]         │
│  [ ◌ Review: Not yet ] [ – Ship: Not yet ]               │
│  ▸ Trail                                                 │
└──────────────────────────────────────────────────────────┘
```

- **Grid:** `grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 16px;`
  (uses `min(100%, 300px)` so `390px` phones never overflow horizontally).
- **Card surface:** `background: var(--panel); border: 1px solid var(--line); border-top: 5px solid <colour>; border-radius: 16px; padding: 18px; display: flex; flex-direction: column; gap: 12px;`
- **Section dividers:** `1px solid var(--line)` with `padding-top: 10px` between controls/linked repos,
  active teammates, and features — clear vertical rhythm with zero cramped text.
- **Mobile (`<= 760px`):**
  - Single-column full-width cards (`padding: 16px`).
  - Action buttons (`Rename`, `Hide`, `Unlink ×`, `Show again`) have `min-height: 40px` tap area (or
    `::after` hit-area expansion to `44px`, matching `.mnote .dismiss` in `styles.css`).
  - Step chips wrap cleanly (`flex-wrap: wrap; gap: 6px;`) with no horizontal scroll.
  - Undo toast sits cleanly above the bottom tab bar (`bottom: 72px; left: 16px; right: 16px;`).

---

## 5. Accessibility & edge cases

| Case | Behaviour |
| --- | --- |
| **Keyboard navigation** | All buttons (`Rename`, `Hide`, `Unlink ×`, `Show again`, `Undo`) and native `<details>` (`Trail`, `Hidden projects`) are focusable with `2px solid var(--green)` `:focus-visible` outline. |
| **Screen readers** | Every `Unlink` button names both repo and parent (`"Unlink sonctka-plays-hub from Sonctka Plays"`). Every `Hide` / `Show again` names the project. Step chips keep their symbol `aria-hidden="true"` and carry full plain words (`"Build: Nova working"`). |
| **All projects hidden** | Main grid shows a quiet empty state: `"All projects are hidden. Open Hidden projects below to bring one back."` |
| **Zero projects heard yet** | Keeps existing calm message: `"No projects yet. They appear when an agent starts work in one."` |
| **Rename error / Show-under error** | Inline `role="alert"` rendered in `var(--low-ink)` (readable in both light & dark mode). |
| **Reduced motion** | `@media (prefers-reduced-motion: reduce)` disables toast slide transitions. |

---

## Hand-off note

- **Next role:** **Owner** (for sign-off on this UX design alongside Spec writer's OpenSpec proposal) → then
  **Builder** (CSS tokens, `ProjectsTab.tsx`, `names.ts` helper, and hide/restore wiring).
- **Feature:** `projects-page-redesign-and-hide`
- **Where this lives:** `openspec/changes/projects-page-redesign-and-hide/ux-design.md`
