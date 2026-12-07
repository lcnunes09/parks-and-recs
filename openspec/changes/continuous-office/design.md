# Design: One continuous office

## Context

Office life (`apps/web/src/office-model/life/*`) is plain TypeScript: pure reducers (`step`, `stepPets`,
`stepCeo`, `talk`, `movesBetween`) over an injected seeded random. It runs in the page from `main.tsx`
(`createLifeStore` + `startLifeClock`), so every page invents its own day. Work lines are also made in the page
(`workLine` in `office-store`), so the chat is per page too. The server only knows agent status
(`OfficeProjection`), the event history (SQLite) and the fun budget (`FunDesk`).

## Decisions

### 1. Move life's pure code into `packages/core/src/life`

The life modules move unchanged from `apps/web/src/office-model/life` (and `chat/work-line.ts`) to
`packages/core/src/life`, exported from `@parks-and-recs/core`, which both the server and the page already
depend on. No new package, no new dependency. The web keeps only drawing code (`draw.ts`, the 3D scene).

### 2. A `LifeHost` in the server owns time

`apps/server/src/life/life-host.ts`:

- Ticks once a second on wall-clock second boundaries: tick `n` is `floor(epochMs / 1000)`. Every office uses
  the same tick numbers, so two computers step at the same instants.
- Inputs, all timestamped: agent state changes from the projection (the note's own `at`, not arrival time),
  your walks, and shared fun-token lines. Applied in `(at, id)` order before the tick they fall in.
- Random: `seededRandom(hash(localDate + officeSeed))`, re-seeded at local midnight. `officeSeed` is the
  install id when sharing is off, and a seed stored on the relay (`GET /seed`, read with the read key) when it
  is on, so all computers share it.
- State: `{ world, pets, ceo, chats }` exactly as the page's `LifeState` today.

Single responsibility: `LifeHost` only orders inputs and calls the pure reducers. Clock, scheduler, history and
the fun desk are injected interfaces (dependency inversion), so tests drive it with a fake clock.

### 3. Catching up: checkpoints and replay

Inputs can arrive late (relay polling is 5–15 s, a computer may have slept). The host keeps a checkpoint of the
whole state every 10 ticks for the last 10 minutes, and one a minute for the rest of the day (about 1,500 at
most), and all of today's inputs. When an input arrives with `at` before the current tick, it restores the
newest checkpoint before `at`, applies the inputs in order and replays the ticks to now. The reducers are pure
and cheap (8 agents, 600 ticks well under 50 ms).

Each local day starts fresh at midnight on every computer: everyone at their desk and new numbers for the day,
with only work states carried over. So an office started after midnight matches one that ran through it.

Built routes are remembered by exact start and end (most trips repeat, such as desk to café). That changes no
route but cut a whole day's replay for 8 agents from about 6 s to about 2.4 s (measured in the build).

On start, the host replays today from local midnight using status changes worked out again from the events
already in the history table (`statusInputs`, which looks for quiet spells every 15 s like the office does);
with sharing on, that table holds every computer's notes. After sleep, the host lives the missed seconds and
tells the page only the latest one. That is what makes "after an update" and "back from sleep" match.

While running, the office works the statuses out the same way, never from when it heard a note: before each
second, if a note came in or a 15 s look is due, it works out today's statuses again and hands the whole list to
the host (`setStatus`), which relives from the earliest one that changed. The work as it stood at midnight is
worked out once a day (`workAt`), so this stays quick with a long history (about 90 ms for 20,000 notes late in
the day, measured). Inputs are kept by id, so the same note heard twice counts once, and the ids of walks and
lines name the computer that made them.

Determinism holds because every office runs the same code on Node's V8 (its `Math` functions are its own, not
the OS's), with the same seed and the same ordered inputs. Two computers on different releases may drift; the
office already shows its version, and the docs say to update both.

### 4. The page becomes a viewer

- Snapshot gains `life: { tick, world, pets, ceo, speaking }` and `chat: ChatLine[]` (newest 100).
- A `life` message each tick carries the same shape (about 2 KB for 8 agents). The page keeps the last two
  frames and interpolates positions for smooth walking; with reduced motion it shows the newest frame.
- `say` messages carry every new chat line (work, life, social); the page no longer makes work lines.
- One new page-to-office message: `{ type: "walk", to: { x, z } | { place } }`. `x`/`z` must be finite numbers
  inside the floor bounds, `place` one of the CEO places; anything else is ignored. The `banter` message and
  `parseBanter` are removed.
- The page's own `?life-seed` and `?life-time` go with its simulation. The browser tests and design screenshots pin
  the office's day instead, with `OFFICE_LIFE_TIME=10:00` and `OFFICE_LIFE_SEED` in the test office's environment
  (never set in a real office), so the same scene shows on every run. The office's chat replaces the `say` message:
  evening thoughts reach a page only as chat lines.

### 5. The chat belongs to the office

A `chat_lines` table (`seq, at, body`), the line kept whole as JSON since only the office writes and reads it.
Lines from before local midnight are deleted at start and when the first line of a new day is said. Work lines are made in the server from projection
changes with the same `workLine` rules and echo check.

### 6. Talk is asked by the office

`LifeHost` calls `FunDesk.banter` itself when a meeting starts or an invite happens. With sharing on, only the
office whose `FunDesk` is on asks; it posts the answer to the relay with its computer key as the very input its
own host plays: `{ kind: "lines", at, id, spot, lines }` for a meeting, `{ kind: "invite", at, id, speaker, text }`
for an invite. Both the relay and every office check a note with the same rules (`parseLifeNote` in core: the
banter line checks of one sentence, at most 80 characters and no secret-looking text; known spots and places; a
plain id), and each office also checks the speakers are in that meeting before feeding it to `withLines`. The
meeting is found by its spot at that moment, which is the same everywhere because the day is. When sharing, the
wait for lines grows from 12 s to 20 s to cover relay polling.

Your walks travel the same way, as `{ kind: "walk", at, id, to }` or `{ kind: "walk", at, id, place }` notes, so
every computer moves you. The cloud key may send neither kind.

The shared seed is made once by the relay (a random UUID kept in its storage) the first time an office asks
`GET /seed` with the read key; nothing can set it.

## Alternatives considered

- **Keep life in the page, save it in the browser.** Fixes a refresh only in that browser, not two tabs or two
  computers.
- **One computer hosts life, the others watch.** Needs a port open between computers, which one-office ruled
  out, and the host must be on.
- **Send the whole world through the relay every second.** About 86k writes a day, over the relay's free plan,
  and two computers would overwrite each other. Sharing the few inputs is tiny and needs no "winner".

## Security

- No new listening port; the server stays on localhost and every page still proves the key first.
- The page gains one input (`walk`), strictly validated; it loses `banter`, so a page can no longer cause a
  model call.
- With sharing on, two new note kinds go through the relay: your walks (floor coordinates or a place name) and
  fun-token lines (model-written words about office life only, which never see your work). They use the
  computer key, are kept at most 24 hours like other notes, and are re-checked on arrival. This is the
  sign-off point named in the proposal.
- The shared seed is read with the read key; it reveals nothing about your work.

## Risks / Trade-offs

- **Drift between computers** if releases differ or an input is lost. Mitigation: replay from midnight on
  start; the next restart re-aligns. Life is decoration, so a brief difference is harmless.
- **More server work.** One tick a second over a few agents is negligible; replay from midnight is a few
  hundred thousand pure steps, done once at start (measured in the build; target under 2 s).
- **A bigger change in one go.** Split into small PRs (see tasks): move code, host on one computer, viewer page,
  chat, then sharing.

## Migration

No data migration. The first start after the update replays today from the history it already has. The
`real-conversations` code is already gone (chat-without-scripts).
