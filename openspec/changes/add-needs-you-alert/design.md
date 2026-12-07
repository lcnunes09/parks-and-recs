# Design: A louder "needs you" alert

## Context

See proposal.md for why. What exists today and shapes the approach:

- **Waiting** is the `blocked` work state. `STATUS[state].group === "needs-you"` drives the raised hand, the pulsing
  ring (`POSES.blocked.ring`), the amber `TrafficLight` (`lightFor`) and the `Padlock` (`atGate`) in `Desk.tsx`.
- **Needs you count** is computed inline in `NeedsYouTray.tsx`: waiting agents (`needsYou(rows)`, longest first) +
  open model questions + model alerts.
- **Office life runs in the office server** (`apps/server/src/life/office-life.ts` → `LifeHost` →
  `packages/core/src/life/day-run.ts`). Every window draws the same `life_lived` frames; inputs are timestamped
  (`status`, `walk`, `lines`, `invite`), so a day replays the same way. Pets live in `core/src/life/pets.ts`
  (`stepPets`, plans `nap | walk | follow`). The frame already knows every agent's state and seat.
- **Reduced motion** is a window concern: `Mover` snaps instead of gliding and `Canvas` renders on demand.
- **The tab** has a fixed `<title>` and the icon links from `add-office-icon` (`favicon.svg`, `favicon-32.png`).
- **Windows talk to the office** over the authenticated `/live` socket (`live-window.ts`): walks and answers go
  in, `agent`, `life`, `model_rules` and others come out. Choices the office keeps are in SQLite next to the
  others (`sqlite-model-approvals.ts` is the closest pattern).

## Goals / Non-Goals

**Goals:** each of the four parts is a small, separately testable unit; one shared "who waits" order so the lantern,
Pixel, the key and the tab never disagree; switches kept by the office so every window agrees (one office).

**Non-Goals:** sounds or system notifications; camera moves; any new hook field or harness change.

## Decisions

### 1. One order of who waits (Single source of truth)

Move the count out of `NeedsYouTray` into a pure function in the web office model,
`needsYouQueue(rows, questions, modelRules) → { agents: string[]; count: number }`, with `agents` in the same order
the tray lists them (longest wait first). The tray, the jump key and the tab all read it. *Why:* today the count is
private to the tray; three copies would drift. *Alternative:* recount in each place, rejected for duplication.

### 2. The lantern: a scene part fed by a model flag

`Desk` gets a `beacon?: boolean` prop and draws a `Lantern` group: a lamp body, a transparent cone beam (additive,
`depthWrite: false`) and a hand sign as an `Html` badge (text "✋", `aria-hidden`), placed about 3.2 units above the
desk so it clears walls from every orbit angle. A `breath(t, reducedMotion)` pure function in `poses.ts` gives the
glow (0.75–1 over ~3 s, sine, never below 0.75 so it never "blinks"; 1 with reduced motion), tested like
`motionAt`. `OfficeScene` passes `beacon = row.state === "blocked" && alerts.lantern`. *Why:* the desk already owns
the light and padlock (Open/Closed: a new prop, no change to the others).

### 3. Pixel's errand lives in shared office life

New pet plan `{ kind: "tell"; agentId: string }` in `pets.ts`. `stepPets` gets `waiting: readonly { agentId; at }[]`
(desks of `blocked` agents, longest first, from the frame's states and seat places) and `tell: boolean`:

- Pixel (`id === "pixel"`) with `tell` on and someone waiting walks (`pathBetween`, trot speed) to a spot
  `TELL_GAP` beside the first desk, on the side away from the chair, and sits (`plan.kind === "tell"`, no movement).
- The waited-for agent leaves the list → next one, or `walk` to `nearestSpot` and nap.
- `tell` wins over `follow`; Mochi is never given `tell`.
- A test checks the sitting spot is ≥ 1 unit from every chair and the door, like `PET_SPOTS`.

Order of waits: the frame stores when each agent's current state began (`status` input time), so "longest" is the
earliest start; ties by seat. With reduced motion `Mover` snaps him there, and `Pet` draws a `tell` pet lying down
when `reducedMotion` (asleep beside the desk), sitting otherwise.

*Why in shared life:* the office already promises one office on every screen; a per-window Pixel would sit at
different desks on the laptop and phone. *Alternative:* draw the errand only in the page, rejected for that reason.

### 4. Switches kept by the office

`NeedsYouAlerts = { lantern: boolean; pixel: boolean; jumpKey: boolean; tabCount: boolean }`, default all `true`.

- Server: `SqliteAlertSettings` (one-row table `alert_settings`, JSON column validated with zod on read; invalid or
  missing → defaults). `office.ts` wires it.
- Live socket: inbound `{ type: "alerts", alerts }` (zod-validated, exactly four booleans, otherwise ignored) saves,
  publishes `alerts_changed` on the bus, and every window gets outbound `{ type: "alerts", alerts }`; a window that
  connects gets the current value with its first state.
- Pixel's switch becomes a life input `{ kind: "alerts", pixel }` added at the time of change, so the day still
  replays deterministically; the value at start goes in `settings.tell`.
- Web: `office-store` keeps `alerts` and a `setAlerts` that sends the message; the UI updates when the office echoes
  it back (the office stays the source of truth).
- UI: `YouCard` gets a "Needs you alerts" section built from one table of `{ key, label }` rows rendered as
  `<input type="checkbox" role="switch">` with visible labels (Open/Closed: a fifth part is one row).

*Alternative:* `localStorage` like the CEO look, rejected because Pixel is shared and she wants one office across
computers; mixing "this browser" and "the office" switches in one list would confuse.

### 5. The jump key

A `useJumpKey(queue, select, enabled)` hook in `App` listens on `window` `keydown`. A pure `nextToShow(queue,
current) → agentId | undefined` picks the agent after the selected one (wraps; first when none selected). The hook
ignores the event when `event.ctrlKey || altKey || metaKey`, when `event.repeat`, and when the target is an `input`,
`textarea`, `select` or `contenteditable`. Key matched by `event.key.toLowerCase() === "n"`. The Needs you hint gains
"Press N to jump to the next one." when `jumpKey` is on and anyone waits. *Accessibility:* WCAG 2.1.4 (character key
shortcuts) is met because the key can be turned off.

### 6. The tab

A `useTabAlert(count, enabled)` hook sets `document.title` from pure `tabTitle(count)` and swaps the SVG icon link's
`href` to a data URL from pure `badgedIcon(svg, count)`: the original `favicon.svg` text (fetched once from the page's
own origin) with a badge group appended: a dark-outlined amber circle at the top right and the number (or "9+") in
dark bold text, readable on light and dark tab bars. Count 0 (or switch off) restores the original title and href.
*Trade-off:* Safari ignores SVG icons and keeps the plain PNG; the title count still shows there. Canvas drawing was
rejected: more code, and jsdom cannot test it.

## Security

- The tab title and icon show only a number: titles appear in screen shares, history and the OS task switcher.
- The new inbound socket message is behind the same token check as the others, size-limited by `maxPayload`, and
  validated strictly (four booleans); anything else is dropped and nothing is echoed.
- The icon data URL is built from our own SVG and a number, never from agent text, so nothing can inject markup.
- No new hook field, network call, dependency or token use.

## Accessibility

Lantern = shape (hand sign + beam) plus colour; tab = number; the tray still lists names in words. Reduced motion:
steady lantern, Pixel snaps and lies asleep. The switches are labelled native checkboxes reachable by keyboard.

## Risks / Trade-offs

- [A permanently waiting agent keeps Pixel at one desk all day] → that is the point; the switch turns it off.
- [The beam could hide the agent's name tag] → beam is translucent and the hand sign sits above the tag; checked in
  the design screenshots.
- [Pixel's sitting spot blocked by a chair in a new wing] → spot computed from the desk's facing; test covers all
  seat positions.

## Migration Plan

New table created on first start with defaults (all on); nothing to migrate. Rollback: revert; the unused table is
harmless.
