# Design: Temporary teammates and the queue

For the developer. Product language is in `proposal.md` and the specs.

## What exists on main (checked 8 December)

- `packages/core/src/state/thread-seating.ts` seats every thread. `EXTRA_NAMES` (Nova, Juno, Milo, Ada, Theo, Lux,
  Kai, Bea, then "Nova 2"), ids start with `extra:`, `extraLook(sessionId)` hashes the session id into look and
  desk, `DEFAULT_MAX_EXTRAS = 4`, a thread past the limit waits (`waitingFrom`, with its project).
- `SeatingInput.end` is the session's end, or 30 quiet minutes after its last note, and `Infinity` while the thread
  waits for the owner. That already gives the leaving rule and the "blocked keeps its person" rule; this change
  gives it a visible moment.
- `office-projection.ts` tells windows that an extra whose thread is over is free ("leaves").
- The web has `office-model/queue.ts` ("Builder, extra", the count line "9 teammates, 1 extra, 1 waiting in line") and
  the Teammates view; `thread-seating` specs say extras sit at a new-hires desk and use no tokens.
- Not present: any personality, any chat line from an extra, a "joined for" text, a leaving moment or walk, a
  per-role queue summary.

## The extra's identity

- Name: today the first unused name by index. Change to a **preferred name chosen from the session id hash**, then
  the next unused name, so the same session gets the same name unless it is taken. Names stay unique among extras
  and are also checked against permanent hires of PR #259 and the main team (see "Overlap").
- Trait: one of eight (`cheerful`, `dry`, `careful`, `curious`, `calm`, `bold`, `kind`, `witty`), picked by another
  slice of the session hash (the same `pick(table, seed, slice)` helper). Added to `ExtraTeammate` as `trait`.
- Chat lines: a table `EXTRA_LINES[trait][moment]` with moments `arrive`, `working`, `social`, `leave`, `return`.
  Each line has a `{thread}` slot filled with the plain thread title. Seeded random, 0 tokens, same as office life.
- Role rules: unchanged. An extra's `role`, sign-off rules, model and desk items come from the role's main
  teammate's roster entry; only name, look, trait and lines are the extra's own.

## The role label

`office-model/queue.ts` builds the label ("Builder, extra") and falls back to "Extra teammate" when the extra has no
`skill`. Make the label one function used by the card, the joined line, the roster rows, the chat and the queue rows,
returning only the role part ("Extra Builder", from the shared `extraRoleLabel()` in core that every screen, Chat included, calls), and no silent fallback ("Extra, role not known" in the normal text colour). A Chat line from an extra who has left is drawn from the extra id alone: name, face and role label are all rebuilt by the same functions. Each screen keeps its own arrangement of name and role; the pipe is the step trail's separator and is not used here.

## Joining and leaving

States for an extra's presence: `arriving` (walks from the door), `seated`, `leaving`, `gone`.

- The seating function stays pure and returns who sits where. A small presence step, next to the projection, compares
  the previous and the new seating: a new extra id means an arrival event; an extra id that is no longer seated means
  a leaving event. Events carry the extra's id, role, trait and thread title.
- Leaving: the extra stays visible for the length of the walk (a short fixed length, seconds set by the prototype, driven by the seeded office-life clock so screenshots repeat), says
  the leave line, walks to the door and is then removed from the roster the windows see. The desk frees at the
  start of the walk so a waiting thread can be seated at once; a leaving extra holds no seat and drops out of the
  count line when the walk starts.
- Windows opened late, or on another computer, see the same result: the leave event is a one-off flourish, the seat
  is the truth. A window that never saw the event just shows the extra gone.
- Restart: the identity depends only on the session id, so a returning session recomputes the same person. A
  session seated again after a quiet exit gets the `return` line. A session that ended properly is not
  remembered: its id would not come back.

## The queue

- Seating already knows each waiting thread (`waitingFrom`, role, project). Add a pure function
  `roleQueue(seats, waiting)` that returns, for each role, `{ main, extras, waiting[] }`. The Teammates view reads it;
  the Threads panel is unchanged; nothing new is sent over the wire except what the projection already carries.
- Follow-ups inside a thread: no field exists and none is added. Hooks tell the office about tool use, permission
  waits and stops. A message typed into a busy thread produces no event until it is acted on. If the platform ever
  adds an event for it, the projection could carry a `followUps` number per thread; this design reserves nothing.
- The coordinator rule is documentation only: `docs/thread-seating.md`, `CLAUDE.md`, the coordinator's and helpers'
  instructions.

## Overlap with PR #259 (permanent hires)

- Separate pools: extras are `extra:*` ids, permanent hires get their own id prefix from that change. Two tables,
  two limits, never merged.
- One shared **name check**: a permanent hire's name is reserved from the extras' name list; an extra skips any name
  worn by a hire or a main teammate. A hire is never seated by role and never made to leave by a thread ending.
- Both use the same card and view components, so a person looks the same in the Teammates view, with a different
  tag ("extra" or "hired").

## Risks

- Same-name collisions across computers if two computers see different hires: the extra skips taken names, and both
  computers read the same hired list, so they agree.
- Leave walk while the desk is already re-seated: the new extra arrives while the old one is leaving; both are
  drawn briefly, which is fine and honest.

## Not decided here

- Trait names and the exact lines (written with the UX designer's voice review).
- How the leaving walk looks (UX designer).
