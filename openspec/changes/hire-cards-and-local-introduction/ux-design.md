# UX Design: Hire cards and local agent introduction

**Change:** `hire-cards-and-local-introduction`
**Status:** Draft for owner sign-off (before task 5.1)
**Target viewports:** Desktop (`1280px+`), Phone (`390px`)
**Colour schemes:** Light and dark (`prefers-color-scheme`)

This specification designs the four user-facing pieces of `hire-cards-and-local-introduction` using the
office's existing visual tokens ([styles.css](../../../../apps/web/src/styles.css)), panel patterns
([ReleaseRows.tsx](../../../../apps/web/src/panels/ReleaseRows.tsx),
[ReleaseCard.tsx](../../../../apps/web/src/panels/ReleaseCard.tsx),
[ThreadsPanel.tsx](../../../../apps/web/src/panels/ThreadsPanel.tsx),
[CardFrame.tsx](../../../../apps/web/src/panels/CardFrame.tsx),
[AgentCard.tsx](../../../../apps/web/src/panels/AgentCard.tsx),
[AgentFreeTime.tsx](../../../../apps/web/src/panels/AgentFreeTime.tsx), and
[TeammatesView.tsx](../../../../apps/web/src/panels/TeammatesView.tsx)).

Core office rule honoured throughout: **words always carry meaning alongside colour**; **orange**
(`--orange`, `--orange-soft`, `--orange-ink`) is reserved strictly for items waiting on the owner.

---

## 0. End-to-end user flow

```mermaid
flowchart LR
    A["Local CLI or relay POST /hires"] --> B["Needs you: New teammates row (orange)"]
    B -->|"Review and hire"| C["Hire card dialog"]
    C -->|"Rename (optional) + Hire"| D["Desk & Board show New mark"]
    C -->|"Decline"| E["Row removed, no desk taken"]
    D -->|"First real activity note"| F["New mark clears automatically"]
    F --> G["Hired teammate card: Let go"]
    D --> G
    G -->|"Let go"| H["Inline confirmation alertdialog"]
    H -->|"Cancel / Escape"| D
    H -->|"Yes, let go"| I["Teammate leaves floor, desk freed"]
```

---

## 1. Needs you waiting row ("New teammates" group)

### Placement & grouping

- Rendered inside `ThreadsPanel` (`apps/web/src/panels/ThreadsPanel.tsx`) right after `ReleaseRows` and
  before `JoinRequests`, inside a dedicated `<section aria-label="New teammates" className="hire-rows-group">`.
- Hidden entirely when there are zero waiting requests (no empty placeholder box).
- Each row carries `data-waiting` so the **phone's waiting cap** and the **Needs you** filter keep waiting
  hire rows visible (matching `ReleaseRows` and `ThreadsPanel` rules).

### Exact copy & contents

| Element | Copy / rule |
| --- | --- |
| Group heading | `New teammates` (with small count when > 1: `New teammates · 2`, and `5 of 5 waiting` quiet aside when at `MAX_WAITING`) |
| State line | `Needs you` (in `--orange-ink`, never colour alone) |
| Proposed name | `intro.name ?? intro.agentId` (plain text, bold) |
| Short job summary | `intro.title ?? intro.role ?? "Proposed teammate"` (single truncated line, 1 line max) |
| Source / place chip | `Local` / `Cloud` / `Scheduled` (slate `--slate-soft` / `--slate` chip so it never competes with orange) |
| Primary action button | Single button: **`Review and hire`** |

No inline Hire / Decline / Rename buttons appear on the row itself. Every decision happens on the Hire card
so the owner always sees the creator's words, model, and permissions before approving (matching `ReleaseRows`).

### Badge count behaviour

- Each waiting introduction adds `+1` to the Needs you badge count (same queue as the tab and `N` key).
- Updating an existing `pending` introduction for the same `agentId` replaces the row in place and does **not**
  increment the count.
- Pressing **Hire** or **Decline** (on this window or another open window) removes the row and decrements the
  count immediately when the live `hires` snapshot arrives.
- The badge count is **never** reduced by the Threads project filter.

### Visual styling (matching `ReleaseRows` / `NeedsYou`)

- Container: `ul.hire-rows`, `role="list"`, `aria-label="New teammates"`.
- Row card: `li.hire-row` with:
  - Background: `var(--orange-soft)` (`#fffaf7` light / `#3a2a1a` dark)
  - Border: `1px solid var(--orange)` with `4px` left accent border in `var(--orange)` (same orange waiting
    cue as `ReleaseRow` and `.thread-row.needs`)
  - Radius: `var(--radius)` (`12px`), padding: `10px 12px`, gap: `6px`
- Button `.hire-review`: matches `.release-review` (high-contrast `--orange-ink` fill with white text, or
  outlined `--orange` matching the office's existing `ReleaseRows` button rule; min touch target `44px` tall on
  phone `390px`).

### Sketch (320px sidebar / 390px phone)

```text
┌─ New teammates ───────────────────────────┐
│ ┌───────────────────────────────────────┐ │
│ │ █  Playtester                  Local  │ │  ← 4px left border: --orange
│ │ █  Plays builds and logs bugs         │ │    bg: --orange-soft
│ │ █  Needs you                          │ │    "Needs you" in --orange-ink
│ │ █  [       Review and hire         ]  │ │    single button (44px on mobile)
│ └───────────────────────────────────────┘ │
└───────────────────────────────────────────┘
```

---

## 2. The Hire card modal / dialog

### Shell & layout

Built with the shared **`CardFrame`** ([CardFrame.tsx](../../../../apps/web/src/panels/CardFrame.tsx)):
- Header stays fixed at top (with proposed avatar preview, name, role/title subtitle, `Needs you` status chip
  in orange, and close `×` button).
- Body is the only scrolling region (with `.card-fade` when content overflows).
- Footer stays pinned at the bottom with the **Hire** and **Decline** buttons.
- `role="dialog"`, `aria-modal="true"` (blocks accidental clicks behind the Hire card while making an approval
  decision), `aria-labelledby="hire-card-title"`.

**Desktop (`1280px+`):** Centered card overlay (or right-docked card matching `ReleaseCard` width,
`max-width: 480px`, `max-height: calc(100dvh - 80px)`), semi-transparent backdrop, `padding: 20px`.

**Phone (`390px`):** Full-width bottom sheet using `CardFrame`'s swipe-down grabber (`.card-grabber`,
`SWIPE_CLOSE_PX = 60`), `width: 100%`, `max-height: calc(100dvh - 24px)`, pinned footer buttons stacked
full-width (**Hire** on top, **Decline** below, each `min-height: 44px`).

```text
Desktop (1280px, max-width 480px)             Phone (390px bottom sheet)
┌──────────────────────────────────────┐      ┌─ ─ ─ ─ ─ ─── ─ ─ ─ ─ ─ ─ ─ ┐
│ (AV)  Playtester                [×]  │      │          ══════            │ grabber
│       Game QA helper                 │      │ (AV) Playtester        [×] │
│       ● Needs you                    │      │      Game QA helper        │
├──────────────────────────────────────┤      │      ● Needs you           │
│  ┌─ Rename ───────────────────────┐  │      ├────────────────────────────┤
│  │ Name in your office            │  │      │ Name in your office        │
│  │ [ Playtester                 ] │  │      │ [ Playtester             ] │
│  │ Leave as is or pick a new name │  │      │                            │
│  └────────────────────────────────┘  │      │ ⓘ Sent by the creator      │
│                                      │      │   (not checked)            │
│  ⓘ Sent by the creator (not checked) │      │                            │
│  Proposed name   Playtester          │      │ Proposed name: Playtester  │
│  Role / job      Plays builds and    │      │ Role / job: Plays builds…  │
│                  logs bugs           │      │ Project: sonctka-plays     │
│  Project         sonctka-plays       │      │ Where it runs: On this     │
│  Where it runs   On this computer    │      │   computer (local)         │
│  Schedule        When you run it     │      │ Model: claude-opus-4-6     │
│  Model           claude-opus-4-6     │      │   (needs your OK)          │
│                  [Needs your OK]     │      │ Permissions claimed:       │
│  Area            Testing             │      │   • None listed            │
│  Permissions claimed (creator's      │      ├────────────────────────────┤
│  words):                             │      │ [ Hire & approve model   ] │
│    • Merge to main                   │      │ [ Decline                ] │
├──────────────────────────────────────┤      └────────────────────────────┘
│ [ Decline ]  [ Hire & approve … ]    │
└──────────────────────────────────────┘
```

### Creator's-words labels & disclaimer

Every detail submitted by the introducing project is untrusted text and MUST be clearly framed as the
creator's words (matching `AskedByBlock` in `ReleaseCard.tsx`):

- Quiet slate banner (`.hire-source`, `--slate-soft` bg, `--slate` text — never orange):
  **"Details below were sent by the creator. The office has not checked them."**
- Field labels (`<dl className="hire-details">`):
  - **Proposed name** — `intro.name ?? intro.agentId`
  - **Role / job** — `intro.title` + `intro.role` (when both present, title as heading line and role beneath;
    if missing, `"Not provided"`)
  - **Project** — `intro.project` rendered with `ProjectChip` (or `"Not provided"`)
  - **Where it runs** — mapped cleanly from `intro.runsOn`:
    - `local` → `"On this computer (local)"`
    - `cloud` → `"In the cloud"` (with existing `.chip-cloud` style)
    - `scheduled` → `"On a schedule"`
    - Plus `intro.scheduleWords` below when provided (e.g. `"Every weekday at 9:00 AM"`).
  - **Model** — `intro.model ?? "Not specified"`. When `tierOf(intro.model) === "needs-ok"`, show a quiet
    inline chip **`Needs your OK`** next to the model name.
  - **Area** — `intro.area` (shown only when present)
  - **Permissions claimed** — `intro.signOff` mapped through `signOffWords(...)` as plain bullets (e.g.
    `Merge to main`, `Delete data`, `Add dependency`, `Publish release`, `Approve proposal`). When empty:
    `"None listed"`.
  - **Identifier** — monospace `intro.agentId` in muted text (`--muted`) so the owner can tell similar names
    apart.

### Inline rename input & validation

- Placed near the top of the card body (above the read-only creator's-words list) so the owner clearly sees
  what name the teammate will join under.
- Label: **`Name in your office`** (`<label htmlFor="hire-rename-input">`).
- Default value: `record.name` (the server's already-adjusted `freeName` value).
- `maxLength={40}`, single-line text input.
- Helper line (`id="hire-rename-help"`): `"You can change this now or later on their card."`
- **Client-side validation (before sending):**
  - Empty / whitespace-only → `"Enter a name to continue."`
  - Contains `<` or `>` or control characters → `"Use plain text without angle brackets."`
  - Inline error message uses `role="alert"`, `--low-ink` text, and `aria-invalid="true"` + `aria-describedby`.
- **Server-side rename collision (`outcome === "name-taken"`):**
  - Do **not** close the Hire card.
  - Show inline error directly under the input: **`"That name is already taken. Pick another name."`**
  - Keep focus inside the input so the owner can edit immediately.
- **How rename submits:**
  - If the owner changed the name and pressed **Hire**, send `rename` then `hire` (or the combined action
    supported by the server); wait for `"ok"` on rename before proceeding to hire so a name collision stops
    the hire cleanly.

### Model-approval wording on the Hire button

| Condition | Hire button label | Helper line above/below button |
| --- | --- | --- |
| Normal model (`tierOf !== "needs-ok"`) | **`Hire <Name>`** (or `Hire` if name is long on narrow screens) | None |
| Model needs OK (`tierOf === "needs-ok"`) | **`Hire and approve <model>`** | `"Hiring also approves this teammate to use <model>."` |
| At office cap (`hiredCount >= 12`) | **`Hire (12/12 hired)`** (`disabled`) | **`"12 of 12 hired. Let one go first."`** |
| Sending request (`busy`) | Spinner + **`Hiring…`** / **`Declining…`** | Both buttons disabled until server replies |

### Decline button

- Secondary button labeled **`Decline`** (plain outlined/neutral button, never red destructive styling —
  declining a stranger's request is safe and calm).
- Pressing **Decline** sends `{ action: "decline" }` immediately with **no extra confirmation** (matching
  `ReleaseCard`'s `"Not now"` — no desk was taken yet).
- On success, the card closes, the waiting row disappears from Needs you, and no character is added.

---

## 3. The "New" mark on desks & portraits

When a teammate is hired and has not yet sent a real activity note, `newHire: true` is set by
`hiredRosterAgents`. It must read clearly as **"new, waiting for first note"** — **never** as working,
healthy, late, idle, or failed.

### Exact pill / badge text

- Pill text: **`New`** (short, single word, Title Case).
- Colour: Teal / neutral slate info tone (`--teal-soft` background, `--teal` border, `--ink` text at ≥ 4.5:1
  contrast; **never** orange, **never** green, **never** red). Note: add a dark-mode-safe `--teal-ink` if
  needed so text stays ≥ 4.5:1 on `--teal-soft`.

### Placement across all 3 surfaces

1. **3D desk name tag (floor scene):**
   - Rendered right beside the teammate's name inside the existing floating nameplate pill:
     `Playtester [New]`
   - Accessible label / tooltip for the desk element: `"Playtester — New, has not reported yet"`.
   - No pulsing dot, no "working" glow, no error/late indicator until the first real note arrives.

2. **Portrait / Teammates Board row (`TeammatesView.tsx` & avatars):**
   - Small `New` pill right after the teammate's name button (matching where `<Star />` sits):
     `[AV] Playtester [New]   Game QA helper`
   - In the **`On now`** column of `TeammatesView`: **`New, has not reported yet`** (in muted/teal text,
     replacing `"Free"`).
   - Never displays the green "working" status dot or "late" warning while `newHire === true`.

3. **Teammate's card (`AgentCard.tsx`):**
   - Under the header status line (replacing `STATUS[row.state].word`):
     **`New, has not reported yet`** with a quiet slate/teal dot (never the green/orange/red status dot).
   - In the `<dl>` details list:
     - `Doing now` → **`New, has not reported yet`**
     - `How long` → `Waiting for first report` (or `—`)
   - When the first real activity note arrives (`newHire` flips to `false`), the `New` pill and
     `"New, has not reported yet"` text clear automatically across all three surfaces without a refresh.

---

## 4. The "Let go" button (hired teammates only)

### Visibility rule

- Shown **only** on cards where `row.member.kind === HIRED_KIND` (hired teammates).
- **Never** shown for built-in roster teammates (verified via delta spec scenario "Built-in team member has no
  Let go button").

### Placement on `AgentCard`

- Placed at the bottom of the card body inside a quiet footer section (`.agent-card-manage`, separated by
  `1px solid var(--line)`), matching how `"Clear diary"` sits below the diary in `AgentFreeTime.tsx`.
- Secondary button labeled **`Let go`**.
- Uses calm muted/warning styling (`.warn` border matching `"Clear diary"` — **not** bright orange, which is
  reserved for items waiting on the owner).

### Single confirmation dialog (inline `alertdialog`)

Pressing **`Let go`** opens one inline confirmation box directly below the button (same pattern as
`DiaryPanel` in `AgentFreeTime.tsx`), **not** a second nested modal over the card:

- Role: `role="alertdialog"`
- `aria-labelledby="let-go-confirm-title"`
- Background: calm amber / neutral box (`.let-go-confirm.calm`, never orange).

**Exact copy:**

- Heading: **`Let go of <Name>?`**
- Body:
  **"This removes <Name> from the office and frees their desk. Their past notes stay in history. The real
  task keeps running until you pause or delete it where it was created."**
- Buttons:
  - Secondary / safe default (receives focus when confirmation opens): **`Cancel`**
  - Confirming action: **`Yes, let go`** (styled with `.warn`)

```text
┌─ Card footer (only when kind === HIRED_KIND) ─────┐
│ [ Let go ]                                        │
│                                                   │
│ ┌─ Calm confirmation box (alertdialog) ─────────┐ │
│ │ Let go of Playtester?                         │ │
│ │                                               │ │
│ │ This removes Playtester from the office and   │ │
│ │ frees their desk. Their past notes stay in    │ │
│ │ history. The real task keeps running until    │ │
│ │ you pause or delete it where it was created.  │ │
│ │                                               │ │
│ │   [ Cancel ]    [ Yes, let go ]               │ │
│ └───────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────┘
```

### Behaviour after pressing

- **Cancel** or **Escape**: closes the confirmation box (`event.stopPropagation()` so the parent `AgentCard`
  stays open), returns focus to the **`Let go`** button, and changes nothing.
- **Yes, let go**: disables both buttons, shows **`Letting go…`**, sends `{ action: "let-go" }`. On `"ok"`,
  the `AgentCard` closes, the teammate leaves the office floor and Team list, its desk becomes free, and all
  open browser windows update live.

---

## 5. Accessibility & edge cases

### Keyboard & focus management

| Control | Behaviour |
| --- | --- |
| Opening **Hire card** | Focus moves into the card (close button or rename input). Tab cycles cleanly inside the dialog (`aria-modal="true"`). `Escape` closes the card without hiring or declining. Focus returns to the `"Review and hire"` button (or the next logical control if the row is gone). |
| **Rename** error | `aria-invalid="true"` + `aria-describedby` pointing to the `role="alert"` error message; focus remains on the input. |
| **Let go** confirmation | Focus moves to **`Cancel`** (the safe action) on open. `Escape` calls `stopPropagation()` and closes only the confirmation box, returning focus to **`Let go`**. |
| 3D desk / **New** badge | Never relies on colour alone; screen readers hear `"<Name> — New, has not reported yet"`. |

### ARIA roles & labels

- Waiting group: `<section aria-label="New teammates">` containing `<ul aria-label="New teammates">`
- Hire card: `role="dialog"`, `aria-modal="true"`, `aria-labelledby="hire-card-title"`, `aria-busy={busy}`
- Creator disclaimer: plain semantic text before the `<dl>` list
- Error messages: `role="alert"` (inline under rename input or inside card footer)
- Live status changes (hiring, declining, letting go, live arrival): `role="status"` polite announcement
- Let go confirmation: `role="alertdialog"`, `aria-labelledby="let-go-confirm-title"`

### Empty, loading, and error states

| State | What the user sees |
| --- | --- |
| **No waiting requests** | `"New teammates"` section is hidden completely. |
| **Waiting queue full (5 of 5)** | Group heading shows quiet aside `5 of 5 waiting`. (New introductions are refused on the server with a plain message.) |
| **Office hired cap reached (12 of 12)** | Hire card still opens so the owner can review or **Decline**, or let someone else go first. **Hire** button is `disabled` and explains: `"12 of 12 hired. Let one go first."` |
| **Submitting (`busy`)** | Active button shows spinner + `"Hiring…"` / `"Declining…"` / `"Letting go…"`. Other action buttons on that card are disabled. |
| **Rename collision (`name-taken`)** | Card stays open; inline alert under rename input: `"That name is already taken. Pick another name."` |
| **Request vanished (handled in another window)** | Card closes cleanly with a polite status note: `"That request was already handled in another window."` |
| **Network / socket error or timeout** | Buttons unlock; inline `role="alert"` line: `"Could not reach the office. Nothing was changed. Try again."` |

### Reduced motion

- Respect `@media (prefers-reduced-motion: reduce)`:
  - Disable card open/close slide transitions and phone sheet swipe snap animations.
  - Replace button spinner rotation with a static indicator (`…` text already carries the busy state).
  - Do not pulse or animate the **New** badge or waiting row border.

### Contrast check

- `--orange-ink` on `--orange-soft` and white text on `--orange-ink`: ≥ 4.5:1 (already verified in
  `styles.css`).
- `--slate` on `--slate-soft`: ≥ 4.5:1 in both light and dark modes.
- `--low-ink` error text on `--panel`: ≥ 4.5:1 in both light and dark modes.
- `--teal` pill border + dark ink on `--teal-soft`: ensure text meets ≥ 4.5:1 in both light and dark modes
  (use `--ink` or a dedicated dark-mode-safe `--teal-ink`, never pale teal text on light teal fill).

---

## Hand-off note

- **Next role:** **Owner** (for sign-off on task 1.2) → then **Builder** (for tasks 5.1–5.4 after sign-off).
- **Feature:** `hire-cards-and-local-introduction`
- **Where this lives:** `openspec/changes/hire-cards-and-local-introduction/ux-design.md`
