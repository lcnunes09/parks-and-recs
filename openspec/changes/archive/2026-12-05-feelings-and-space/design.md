# Design

## Context

- `Character.tsx` draws the face as fixed boxes: white eyes with dark pupils, hair-coloured eyebrows, cheeks
  and a straight mouth (`#8a3a3a`), which reads as neutral or sad.
- Office life (`office-model/life`) is pure and seeded: `step` moves agents along routes from `pathBetween`,
  which avoids walls, furniture, plants and planters but knows nothing of other characters. Pets (`pets.ts`)
  and you (`ceo.ts`) walk the same way.
- Needs are 0..1. `needWord` already splits them into low (< 0.34), okay and full.
- Hunger arrives with `hunger-lunch-rush`. This change builds after it.

## Decisions

### 1. Mood is a pure function

`moodOf(state: WorkState, life: AgentLife | undefined): Mood` in a new `office-model/life/mood.ts`, using
one ordered table of rules (Open/Closed: a new mood is one row), with the order from the proposal. Ping-pong
(`plan.playing`) and lunch (`food` set) force happy. Without office life (tests, reduced data) it falls back to
the status alone: worried, focused, proud or happy.

### 2. Faces from a table

`FACES: Record<Mood, Face>` in `office-model/faces.ts` describes eyes (open, half, aside), brows (level,
raised, lowered) and mouth (smile, flat, o, grin) as small numbers. `Character` takes an optional `mood` and
draws from the table: a smile is three short boxes in a shallow curve, and half-closed eyes are a skin-coloured
lid box over the top half. The CEO passes `happy`. Reduced motion doesn't affect faces, because they don't move.

### 3. Personal space by stepping aside

Each tick, before an agent, pet or you moves, `step` collects the other characters' positions. If one is
within 0.6 m ahead along the route (in front, within ±60°), the walker takes a side point 0.5 m to its right
of the blocker. The side point is kept only if it is on open floor (`insideAny` with the furniture), and the
walker continues from there to the rest of the route. If neither side is free, the walker waits, up to 3 s,
then carries on, so two walkers can never lock each other. Seats already keep sitters apart. Your visiting
spots move to free ground next to each spot (see the sofa fix). Pets use the same check.

*Alternative considered:* a full avoidance step on the route graph with other characters as moving obstacles.
It is more exact but costs more on every tick and makes routes jump about. Stepping aside is cheap, predictable
and good enough at office speeds.

### 4. Notes from building it

- The side point is checked with the same straight-line test the routes use (`walkable`: no wall or
  furniture between the walker and the side point, or between the side point and the next turn), which is
  stricter than checking the point alone.
- The page moves time on once a second, about 1.4 m of walking, which is longer than the 0.6 m personal-space
  bubble. So each move is checked in pieces of at most 25 cm, or a walker could jump past someone in one tick.
- While stepping aside the walker does not look for people in the way, so it cannot keep stepping aside from
  the same person.
- Agents step around other agents, you and the pets; you step around agents and pets; pets step around
  people and each other. A pet trotting after you already keeps a 1 m gap.

## Risks / Trade-offs

- **Brief overlaps can still happen** when two walkers squeeze past in a doorway. The 3 s rule prefers moving
  on to standing stuck.
- **Faces are small** at the default zoom. The card's "Feeling" line carries the meaning.
