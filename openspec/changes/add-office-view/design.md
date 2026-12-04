# Design

## Context

- `apps/server` serves `POST /events`, `GET /health` and `GET /live` on `127.0.0.1:4317`, with a Host-header
  check. `/live` takes the token as its first message, then sends `{type:"snapshot", agents}` and
  `{type:"agent", agent}` per change. `agents` are `AgentDisplayState` (`agentId`, `state`, `project?`,
  `tool?`) for every roster agent, from `agentStatesFrom()` in `packages/core`.
- `team/roster.yaml` gives ids and kinds only; the roster reader (`parseRoster`) is a small line reader for those
  two fields.
- Events already allow an optional one-line status line (`label`, at most 80 plain characters, secret-checked);
  the projection does not keep it yet.
- The look was set with the owner through a clickable prototype
  (https://claude.ai/artifact/XzR2Ue1ipkGVCMiBd5E2aq). The prototype is a sketch, not code to copy.
- Releases are a `git archive` of the tag; the updater runs `npm ci --omit=dev`, so build tools are not
  available on the owner's computer. Whatever the browser needs must be built in CI and shipped.
- The owner runs the office in WSL and opens it from a Windows browser via `localhost` forwarding.

See proposal.md for why.

## Goals / Non-Goals

**Goals:** a small, testable browser app whose 3D layer is a thin skin over plain, tested logic; no
internet at runtime; the token never leaks into history, logs or third-party code.

**Non-Goals:** art assets, animation rigs, routing, multi-page app, server-side rendering, any new server
endpoint that changes data.

## Decisions

### 1. Layers inside `apps/web` (Single Responsibility, Dependency Inversion)

```
apps/web/src/
  office-model/      pure TypeScript, no React or three: types, summary counts, ordering, status words
                     and colours, doing-now words, projects view, slot-to-place and wings, default looks,
                     "since" formatting
  live/              OfficeConnection: opens /live, sends the key, parses messages, reconnects with
                     back-off; depends on a small Socket interface so tests use a fake
  key/               KeyStore: reads the key from the link fragment, stores it, clears the fragment
  store/             a Zustand store fed only by OfficeConnection (one source of truth for the UI)
  panels/            React DOM: SummaryLine, TeamList, NeedsYouTray, Tabs, ProjectsTab, BoardTab, AgentCard,
                     OfflineBanner, KeyHelp
  scene/             React Three Fiber: Lot (park, street), Building (areas, rugs, planters, café, game
                     corner, wings), Desk (+ DeskItem), Character (face, look, poses), Ceo, CameraRig
  App.tsx            composition root: picks the 3D scene or the "no 3D" note
```

- Everything a spec scenario checks (counts, order, words, colours, seats, wings, default looks, projects,
  reconnect, key handling) lives in `office-model`, `live` and `key` and is unit-tested without a browser.
  The 3D layer only reads the store and draws (Single Responsibility).
- Characters, desk items and areas are small components chosen from lookup tables (`HAIR_STYLES`,
  `ACCESSORIES`, `DESK_ITEMS`), so a new hairstyle or desk item is one new entry (Open/Closed).
- *Why Zustand:* a tiny store that both the DOM panels and the 3D scene can subscribe to without
  re-rendering the whole tree. *Alternative:* React context, which re-renders every consumer on each change.

### 2. Data the window needs from the server (small additive changes)

- **Roster fields:** each agent may add `title` (for example `QA tester`), `role` (one line), and a `look`
  block (`skin`, `hair`, `style`, `accessory`, `shirt`) and `desk` (up to three item names). All optional.
  `parseRoster` grows from a line reader into a real YAML parse with a Zod schema, since nested fields are
  now needed; unknown item or style names are refused with a clear message. Looks default from a hash of the
  agent id, so they are stable without being set.
- **Team list:** the `/live` snapshot gains `team: [{agentId, title, role, kind, look, desk, seat}]` in
  roster order. Older clients ignore the extra field.
- **Since:** `SessionState` gains `stateSince` (ms), set when a session's state changes; `AgentDisplayState`
  gains `since`. When the quiet period turns a session idle, `since` is the moment the period ran out.
  Derived from events, so a restart replays the same value (spec: "Same history, same picture").
- **Status line:** the engine keeps the latest note's `label` per session while its state lasts;
  `AgentDisplayState` gains `statusLine?`. Nothing new is collected: the field was already approved.

### 3. Seats and growth

- Desks are numbered slots: 0–7 are the starting areas (hot desks, Planning, Build, Ship), 8–11 the new-hires
  pod, then 8 per wing (12–19 wing 1, 20–27 wing 2, …). The web app turns a slot into a place in the room.
- `assignSeats(teamIds, remembered)` in core is pure: an agent keeps its remembered slot; a new agent takes its
  preferred starting slot if it has one and it is free (so the Builder sits in Build), otherwise the lowest
  free slot from 8 up. Slots of agents no longer on the roster are freed for the next hire, so nobody else moves.
- The server remembers slots in the office database (`seats` table: agent id, slot), so seats survive restarts
  and roster edits. The office never writes to the roster.
- The team list in the live snapshot carries each agent's `seat` slot.
- *Alternatives considered:* seats from roster order alone (simple, but removing an agent would move everyone
  below it, which the spec forbids); a seat number typed into the roster (more to edit by hand, easy to clash).
- A wing is a building block with its own floor, walls, rug and desks; the camera's start view widens to fit.

### 4. Serving the page from the office server

- `apps/web` builds with Vite to `apps/web/dist`. The server serves it with `@fastify/static` from the
  installed version folder at `/` (only `GET`, only files under `dist`, no directory listing).
- *Why the same server and port:* one origin, so the page's WebSocket and the Host check already work and
  nothing else needs to listen. *Alternative:* a separate static server, a second port to secure for no gain.
- Response headers on the page: a strict Content-Security-Policy (`default-src 'self'; connect-src 'self';
  img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'`),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. Fonts are system fonts.
- The release workflow runs `npm run build` (already does), then adds `apps/web/dist` to the package
  (`tar` append after `git archive`), so `office:update` needs no build tools.

### 5. The key in the browser

- `npm run office:open` prints `http://localhost:4317/#key=<token>`. A fragment is never sent to the
  server or written to its logs. On load, `KeyStore` moves it into `localStorage` and removes it with
  `history.replaceState`.
- *Why `localStorage`:* the spec asks the plain address to work next time. The risk is a script on the same
  origin reading it; the CSP above allows only our own built files, and the page renders no HTML from
  agent data (React escapes text). The key is already a file the owner can read on disk.
- If the server closes `/live` with 1008, the key is wrong: `KeyStore` clears it and the page shows
  `KeyHelp`. Other closes trigger reconnect with back-off (0.5 s doubling to 10 s, with jitter from an
  injected random source).

### 6. The 3D room

- Built from primitives (boxes, cylinders, low-poly spheres) and small canvas-drawn textures (floor tiles,
  rugs, books, leaves): no model files to download or license. Isometric look from an orthographic camera.
- Characters: box head with eyes, brows, cheeks and mouth; hair styles and accessories from the lookup
  tables; arms and legs on pivots. Poses per status are small rotations. Animation amplitude comes from the
  store's `reducedMotion` flag (`prefers-reduced-motion`).
- Name tags, project chips, speech bubbles and area labels are HTML overlays (drei `Html`), so text is crisp,
  escaped and readable by screen readers.
- Camera: drei `OrbitControls` on an orthographic camera, clamped tilt and zoom, buttons to turn 90°, zoom
  and reset.
- WebGL check on start; without it, `App` shows only the panels and a note.
- Status colours and words come from one table in `office-model`, reused by the dot, list, board, card and
  summary, in the most-urgent-first order of `WORK_STATE_PRIORITY` from core.
- Doing-now words: `statusLine` if present, else `TOOL_PHRASES[tool]` (Bash → "Running a command", Edit →
  "Editing a file", Read → "Reading files", Grep/Glob → "Searching the code", WebSearch/WebFetch → "Looking
  things up", Write → "Writing a new file", other → "Using <tool>"), else the status word.

### 7. Tests

- Vitest + jsdom + Testing Library for `office-model`, `live`, `key`, `store` and `panels` (90% floor
  like the rest of the repo). The 3D `scene` is excluded from coverage and covered by the browser test.
- Playwright smoke test in CI (closes CI/CD task 2.5): start the server with a temporary `OFFICE_HOME`,
  open the private link, post two events, and check the summary line, roster order and agent card, plus
  "no key" and "offline then back" paths. Uses the Chromium that Playwright installs in CI.

### 8. Security

- Read-only: the page cannot change anything; `/live` sends nothing back except the key.
- No third-party requests at runtime (CSP `connect-src 'self'`); all code is bundled at build time.
- Agent data (names, projects, tools, status lines) is shown as text only, never as HTML.
- The Needs you tray only shows asks; it cannot approve. Answering from the office is a later change with
  its own fail-closed design.
- The static route serves only built files; requests outside `dist` get 404.
- The existing Host check covers the page too, so a web page elsewhere cannot embed or read it
  (`frame-ancestors 'none'` blocks framing).

### 9. Dependencies (owner sign-off)

Versions are at least two weeks old and checked for peer compatibility.

| Package | Version | Kind | Why |
| --- | --- | --- | --- |
| @fastify/static | 10.1.12 | server runtime | serve the built page |
| react, react-dom | 19.3.1 | web (bundled) | UI |
| three | 0.187.0 | web (bundled) | 3D engine |
| @react-three/fiber | 9.8.2 | web (bundled) | React bindings for three |
| @react-three/drei | 10.7.9 | web (bundled) | camera controls and text overlays |
| zustand | 5.1.0 | web (bundled) | shared UI store |
| yaml | 2.9.1 | core runtime | read the roster's nested look and desk fields |
| vite | 8.3.8 | dev | build and dev server |
| @vitejs/plugin-react | 6.3.0 | dev | React support for Vite |
| @types/react, @types/react-dom, @types/three | 19.3.0, 19.3.0, 0.187.0 | dev | types |
| @testing-library/react | 16.3.3 | dev | panel tests |
| jsdom | 31.0.1 | dev | browser-like test environment |
| @playwright/test | 1.65.1 | dev | browser smoke test in CI |

Web packages are bundled into `dist` at build time, so they are dev dependencies of the release install
(`npm ci --omit=dev` skips them).

## Risks / Trade-offs

- [3D bundle size, roughly 1 MB] → loaded from the local disk only, so it opens fast; split the 3D scene
  into its own chunk so the panels appear first.
- [WebGL missing in some WSL or remote-desktop setups] → the panels work without it (spec requirement).
- [Key in `localStorage`] → strict CSP, no HTML from data, same trust level as the key file on disk.
- [Windows browser reaching WSL] → `localhost` forwarding is on by default in WSL 2; the WSL guide covers
  `networkingMode=mirrored` if it is off.
- [Primitive art looks plain] → intended for this step; art packs are a later change behind the same
  `Character` and `Desk` components.

## Migration Plan

Additive. The snapshot and roster gain optional fields; old data replays unchanged (`stateSince` is
derived on replay). Rollback is `npm run office:rollback`, which returns to a version without the page.
