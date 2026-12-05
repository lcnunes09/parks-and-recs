# Design

## Context

- The office page (`apps/web`) already draws every agent at its desk from `AgentRow`s in the zustand
  `office-store`, with poses from the `POSES` table, places from `placeForSeat()`, looks from `lookFor()`
  and a shared `CEO_LOOK`. Area positions live in `office-model/places.ts`; the café, sofa corner, game corner
  (with the ping-pong table) and the lakeside park are drawn by `scene/Building.tsx` and `scene/Lot.tsx`.
- `office-model/random.ts` already has `seededRandom(seed)` (mulberry32) "for office life".
- Status comes only from the server's `/live` stream (`snapshot` and `agent` messages). Off-shift agents
  already have `present: false` in `POSES`.
- The page has a strict CSP (`connect-src 'self'`) and loads nothing from the internet.
- `KeyStore` shows the pattern for browser storage that may be blocked (it falls back to "not stored").

## Goals / Non-Goals

**Goals:**

- All of life's decisions in plain TypeScript with no React or three.js, driven by an injected clock and an
  injected seeded random source, so a test can replay hours in milliseconds and get the same result each run.
- The 3D layer only draws positions and poses it is given.
- Status and Needs you never wait for, or depend on, life.

**Non-Goals:** path-finding around every obstacle, physics, saving life state across reloads, syncing life
between two browsers, any server change.

## Decisions

### 1. A pure simulation step

`office-model/life/` holds the model:

| File | Job |
| --- | --- |
| `needs.ts` | `Needs` = `{energy, coffee, fun, company}` in 0..1; `decay(needs, seconds, busy)` and `fill(needs, activity, seconds)` |
| `spots.ts` | One table of spots: id, words ("the café"), position, the need it fills, capacity, pose (sit, stand, play) |
| `choose.ts` | `chooseSpot(needs, free spots, random)`: weight = (1 − need level)² + 0.15, so the emptiest need usually wins but never always |
| `paths.ts` | Straight walks through a few hallway waypoints (door, corridor, desk row) so nobody walks through walls |
| `step.ts` | `step(world, rows, seconds, random) → world`: the only function that moves time forward |
| `pets.ts`, `ceo.ts` | Pets wander and nap; the CEO walks to a clicked point or a named spot |

`World` is plain data: for each agent its needs, its plan (`at-desk`, `walking-to`, `at-spot`, `waiting-for-partner`,
`arriving`, `leaving`), position and how long it has been doing it; plus pets and the CEO.

`step` is a reducer: same inputs, same output, no hidden state. It applies three rules in this order:

1. **Work wins.** Any agent whose status group is working or needs-you gets the plan "walk to desk" (or "at
   desk" if there). This runs first so nothing later can override it.
2. **Shifts.** A change to or from off shift becomes "arriving from the door" or "leaving through the door".
3. **Free time.** Free agents count down a dwell timer; when it ends they pick a spot with `chooseSpot`.
   Ping-pong pairs are formed here: a lone player gets a 40 second wait, then picks again.

*Why a reducer?* It makes every scenario in the spec a short unit test ("given these rows and this seed, after
10 minutes the tired agent is on the sofa"), and keeps React, three.js and timers out of the logic (Single
Responsibility). New spots or activities are new rows in `spots.ts`, not new branches (Open/Closed).

*Alternative considered:* letting each 3D character decide in its own frame loop, as the prototype did. It is
quicker to write but impossible to test without a browser, and two characters cannot coordinate ping-pong
cleanly.

### 2. Ticking and drawing

- A small `life-store` (zustand) holds the `World` and a `tick(now)` action. `LifeClock` calls it once per
  second from `setInterval`, with `Date.now` and `seededRandom` injected at the composition root
  (`main.tsx`). The seed is the page-load time, so each visit plays out differently; tests pass a fixed one.
- The scene reads positions from the life store and moves each character smoothly towards its target in
  `useFrame` (simple interpolation at walking speed). With reduced motion, it jumps to the target and the
  walk cycle is off.
- Status rows stay in `office-store`; `step` reads them but never writes them. The Needs you tray, summary
  and Board do not import anything from life.

### 3. Walking as the CEO

- A click on the floor mesh walks you there; a click on your desk walks you back. The orbit controls already
  distinguish a click from a drag (pointer moved less than 4 px between down and up); we keep that check in
  one helper used for both.
- Keyboard: your row in the team list becomes a button that opens a small menu, "Walk to: Desk, Café, Sofa,
  Game corner, Park", each a real `button`.

### 4. Your look

- A "Your look" section on your CEO card: five small selects (hair style, hair colour, skin, shirt, accessory)
  from the same lists `defaultLook()` uses.
- `CeoLookStore` saves it in `localStorage` under `parks-and-recs.ceo-look`, the same way `KeyStore` handles
  blocked storage. On read, every field is checked against the allowed lists; anything else falls back to
  `CEO_LOOK`. `CEO_LOOK` stays the default (long dark hair).

### 5. Needs on the agent card

`NeedBars` shows four `<meter>` elements (min 0, max 1) with visible labels and `aria-valuetext` such as
"Coffee: low". The place line uses each spot's words ("At the café", "Walking to the park").

### 6. Tests

- Unit (Vitest): needs decay and fill; `chooseSpot` frequencies over 1,000 picks with a fixed seed;
  `step` scenarios from the spec (work wins from the park, Needs you while away, ping-pong pairing and
  timeout, shift arrival and departure, reduced-motion snap is a scene concern so not here); `CeoLookStore`
  validation and blocked storage; `NeedBars` words.
- One browser test: the CEO walks on click, and an agent that starts working while away ends at its desk.
- The design check screenshots get a fixed life seed so they stay comparable.

## Risks / Trade-offs

- **Busy rooms look crowded.** Spots have a capacity; a full spot is not chosen.
- **CPU on a laptop.** One tick per second plus interpolation is cheap; reduced motion and a hidden tab
  (`document.hidden`) pause the walk animation.
- **Different browsers see different scenes.** Accepted (non-goal); status stays identical because it does not
  come from life.
- **Walk-back delay could hide urgency.** Prevented by design: the tray, ring and status update at once; only
  the character's walk takes time.

## How it touches the harness

Life reads only status groups that the hooks already report and adds no fields, events or calls. It never
moves an agent that is working or waiting for you away from its desk, so nothing in the room contradicts
what the harness says. The future Harness proposal's run badges and gate padlocks sit on name tags and desks,
which life keeps in place for busy agents.

## Security

- No network: life adds no fetch, WebSocket message or endpoint, so the CSP and the token flow are unchanged.
- The only new stored value is your look in `localStorage`. It is treated as untrusted input: parsed as JSON
  in a try/catch, every field checked against a fixed list, never put into HTML (it only picks colours and
  shapes).
- Pet names and spot words are fixed text in the code; nothing from agents is shown by life.
- 0 tokens: no LLM call exists in this change; the fun wallet is untouched.
