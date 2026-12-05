# Design

## Context

- Office life lives in `apps/web/src/office-model/life/`: `needs.ts` (`NEED_IDS`, `decay`, `fill`, `level`),
  `spots.ts` (the `SPOTS` table, one `fills` need per spot), `choose.ts` (weight (1 − level)² + 0.15 per spot),
  `step.ts` (the reducer) and `store/life-store.ts` (`tickLife`, `startLifeClock`, 1 s ticks).
- The clock is injected at the composition root (`main.tsx`); `random` is a seeded source.
- `NeedBars.tsx` draws one `<meter>` per entry of `NEED_IDS`, so a fifth need gets a fifth bar for free.
- The lakeside park is drawn in `scene/Lot.tsx`; the bench seats are at x −19.5/−18.5, z 4.

## Goals / Non-Goals

**Goals:** hunger behaves like the other needs; the lunch rush is a pure function of the local time of day, so
a test can set the clock to 12:15 and replay it; no new branches in `step` for one more spot.

**Non-Goals:** configurable lunch hours, food stock, saving needs across reloads.

## Decisions

### 1. Hunger is a fifth row, not a special case

`NEED_IDS` becomes `["energy", "coffee", "hunger", "fun", "company"]`. `decay` is rewritten as a loop over
`NEED_IDS` with a `USED_PER_HOUR_WORKING` map (hunger 0.3/h) so a sixth need would also be one row (Open/Closed).
`FULL` gains `hunger: 1`. `needWord` and `NeedBars` need no change beyond the label "Hunger".

### 2. Spots can fill more than one need

`Spot.fills: NeedId` becomes `Spot.fills: readonly { need: NeedId; rate: number }[]`, where `rate` is a share
of the normal fill speed. Café: coffee 1, hunger 0.3. Lunch table: hunger 1. Others: their one need at 1.
`fill(needs, need, seconds, rate = 1)` takes the rate. `chooseSpot` weights a spot by its emptiest filled need,
weighted by rate, so the café still mostly reads as "coffee".

New row: `{ id: "lunch", words: "the lunch table", capacity: 4, pose: "sit", seats: … }`, a picnic table in the
park east of the bench (around x −16.5, z 5.5), two seats on each long side facing the table.

### 3. The lunch rush is a multiplier from the time of day

`lunchRush(minutesSinceMidnight): number` in a new `life/day.ts` returns 3 between 12:00 and 13:30 and 1
otherwise. `decay` takes an optional `hungerFactor`, and `step` gains a `minuteOfDay` input. `tickLife` reads it
from the injected clock with `new Date(now).getHours() * 60 + getMinutes()`, which is the computer's local time
zone, as CLAUDE.md asks. Being a plain number in, tests pass 735 (12:15) or 600 (10:00) directly.

*Alternative considered:* forcing every free agent to the lunch table at noon. It is simpler but looks scripted
and breaks capacity; letting hunger drop faster keeps the needs model in charge and gives a natural rush.

*Found while building:* a faster hunger alone was not enough. With the usual one-to-three-minute stays, agents
ate for a moment and left, and the sofa or café won the hour on some seeds. Lunch is now a proper break of ten
to twenty minutes (`LUNCH_STAY` in `step.ts`). With that, the lunch table is the most common noon spot on every
seed tried (1, 2, 3, 5, 7, 11).

### 4. Food bubbles

`AgentLife` gains `food?: "sandwich" | "ramen" | "sushi"`, picked with `random` when the agent sits down at the
lunch table and cleared when it leaves. The room draws it with the existing speech bubble component and a small
drawn icon (no emoji font, no new library). Reduced motion shows the bubble without the bob.

## Risks / Trade-offs

- [Two browsers on one office could disagree on who is at lunch] → already accepted by office life: places may
  differ, status never does.
- [Five bars make the card taller] → the bars are compact; the design check screenshot shows the change.
- [The design check uses a fixed seed but the real clock] → the design shots pass a fixed time (10:00) so the
  lunch rush never changes them.
