# Design: A bigger office that stays readable

For the developer. Product language is in `proposal.md` and the specs. Checked against `main` on 8 December,
after the hiring and temporary teammates specs (both merged, not yet built).

## Update 23 December: what is built, and what grows

Checked against `main` (e644d58). **None of this change is built.** `places.ts` still has the 8 starting desks, the
4-desk new-hires area and wings of 8; `seats.ts` still numbers desks 0, 1, 2…; `Building.tsx` still draws wings of
8; `spread-labels.ts` only nudges tags apart; `thread-seating.ts` still counts `DEFAULT_MAX_EXTRAS = 4` in total;
`HIRE_LIMITS.hired = 12` sits in `core/hires`, and both the office (`hire-desk.ts`) and the relay (`mailbox.ts`)
read it; `parseMaxExtras` allows 0 to 20 and `team/roster.yaml` says `max_extras: 4`. There is no hires wing, pod,
standing desk, label level, floor sign, Fit all, map, tap row or seat count. So the plan can still be changed
without migrating anything but the seat book (task 1.2).

What this update changes, and why:

| Part | Before | Now | Why |
| --- | --- | --- | --- |
| Hires | 12, one wing of 3 rows | 24, blocks of 12 | Hires keep arriving: the Hire card, suggested teammates from threads, many cloud projects |
| Pods | 6 roles | every role that can have extras: 8 today | Generalist and Codex get extras too (`unknown` holds Generalist, Codex has its own pool), so they would crowd the six standing desks |
| Capacity | 8 + 12 + 24 + 6 = 50, line from 45 | 8 + 24 + 32 + 6 = 70, line from 63 | The sum of the above |
| Name levels | 3 (8, 16) | 4 (8, 16, 40) | 60 rings on one screen is a pile, not a picture |
| Growth | wings east, park moves to x 58 | new space at the far end, park moves once past the largest size | Growing twice must not move rooms built after the first |
| Limits | scattered constants | one `OFFICE_LIMITS` table | Seats, pods, map, calm line and the relay must agree |

## What exists on main (checked 8 December)

- `packages/core/src/team/seats.ts` hands out numbered desk slots: 0 to 7 for the starting crew, 8 to 11 for the
  new-hires pod, then 8 more per wing. A desk never moves once given (the seat book remembers it).
- `packages/core/src/view/places.ts` turns a slot into a place (`AreaId`: hot-desks, planning, build, ship,
  new-hires, wing), with `WING_WIDTH`, `DESKS_PER_WING = 8` and `wingsFor(seats)`.
- `apps/web/src/scene/Building.tsx` draws the room and its wings, one wing per eight desks, the first one signed
  "New wing". Wings extend sideways from the room.
- `apps/web/src/office-model/spread-labels.ts` already spreads name tags that overlap. It does not choose a level.
- `packages/core/src/state/thread-seating.ts` seats threads and extras (`DEFAULT_MAX_EXTRAS = 4`, waiting rows).
- Not present: a hires wing of its own, pods, standing desks, label levels, floor signs, Fit all, a map, the phone
  tap row, any seat count.

## Seats as a layout table

One table in core, pure and shared by the server and the web app, lists every place the office can have:

| Place | Slots | Built when |
| --- | --- | --- |
| Home office (starting areas, hot desks) | the 8 starting desks, plus the role rooms' hot desks | always |
| Hires wing, block 1 | 12 (3 rows of 4) | first hire |
| Hires wing, block 2 | 12 (3 rows of 4) | the 13th hire |
| Extras pod, one per role that can have extras (8 today) | 4 each | first extra of that role needs a seat the role room cannot give |
| Standing desks | 6, along a wall of the home office | always |

Every number in the table comes from one module, `OFFICE_LIMITS` in core: `hired: 24`, `waiting: 5`,
`extrasPerRole: 4`, `hiresBlock: 12`, `podDesks: 4`, `standing: 6`. `HIRE_LIMITS` becomes a view of it (so the
relay keeps importing the same name), blocks are `ceil(hired / hiresBlock)`, and capacity, the map, the calm line
and the scene all read the table. Changing a limit later is one number plus its sign-off, and a test asserts that
`podDesks >= extrasPerRole` and that blocks hold the hire limit. The roles that have pods come from the roster's
role list (every role that can have extras), never from a constant of eight.

- `places.ts` keeps `AreaId` but replaces `new-hires` and `wing` with `hires-wing`, `pod:<role>` and `standing`.
  Old slot numbers stay valid: a remembered desk 8 to 11 still maps to a hires desk, so nobody moves after the
  update. Slots 12 and up in the old wings are remapped once, in a migration test with a real seat-book fixture,
  to the next free hires desk, and the migration is the only place that knows the old numbering.
- Seat ids are `<area>:<index>`, not bare integers, because a pod's desks come and go and a bare number would
  mean different desks on different computers. The seat book stores the string.
- `buildState(seats)` returns which wings and pods exist. It is derived from the seat book and never stored, so
  "built when needed" cannot disagree with who sits where. "Kept once built" is the one stored fact: a small
  `built` set (hires wing, pods by role) written when a place is first used and never cleared.

## The seat order

`seatThreads` gains one pure function, `pickSeat(person, taken, built)`, that walks the fixed order from the spec.
It is a table of rules, not nested conditions, so a new place type is one new row (open for extension, closed for
change). A person who needs the owner and finds their role room full takes the room's least-recent quiet seat; the
displaced person is re-run through `pickSeat` and lands elsewhere, which keeps the "nobody else is moved" promise
for everyone else. Ties are broken by the stable id, so two computers agree.

## The extras limit

The owner chose 4 extras for each role. Today `DEFAULT_MAX_EXTRAS = 4` counts in total, so this change needs the limit
to count per role (one change in `thread-seating.ts`, where `hired < maxExtras` becomes a count of the extras held
for the same skill, plus the temporary teammates scenarios that say "four extras"). The team-list key `max_extras`
keeps its name and its range (0 to 20) but now means "for each role"; a lower value an owner set stays lower, a
default install goes from 4 in total to 4 for each role, and the release notes say so. Fairness across projects is
unchanged: the line is first come first served, whichever project asks, so one busy project can hold a role's four
extras and the others wait for that role only. A role's pod is built at its first extra and the standing desks catch
whatever the pods cannot hold. A pod is always built with four desks, and pod size and the limit are separate constants,
so the pods already fit. A test asserts that the pod size is at least the largest per-role limit the setting allows.

## Seat count and the calm line

`seatCapacity(limits)` = home desks + hires limit + pod desks that the extras limit can fill + standing desks.
With 4 extras for each role and eight roles that can have extras the capacity is 70 (8 home desks, 24 hires, 32 pod
desks and 6 standing desks) and the line shows from 63. (Had the limit stayed 4 in total, capacity would be 30 with at most 24 taken, and the line could
never show.) The server adds
the count to the existing state projection; the web app shows the line when `taken / capacity >= 0.9`. The ratio
is a constant next to the capacity function.

## Label levels

- A pure function `labelLevel(visibleCount, previous)` returns `full | name | ring | crowd`, with the thresholds 8,
  16 and 40 and a hold: the new level applies only after the count has stayed past the boundary for 2 seconds (a timer in the
  web layer, the function itself stays pure and takes the held count). Prevents flicker while people walk.
- "Visible" means a tag whose character is inside the camera frustum and larger than a few pixels. The count runs
  once per rendered frame batch, not per character, and reuses the projection `spread-labels.ts` already does.
- The crowd level draws no rings: the people are plain figures, the chips carry the counts, and a hover or tap
  still names a person. A chip for hires counts per block ("Hires 12" over each block) because hires are not one
  role. Because the count is of what is on screen, a close-up of one pod is never in the crowd level.
- Full tags for needs-you and the picked teammate bypass the level and render in a separate top layer.
- "Different from the people around" for project and cloud text is decided in `office-model`: a label shows a
  facet only when its value is not the value of the majority of visible tags. Pure, covered by tests.
- Rings use the role colours already used for rugs and pods (one palette module), and each ring has an accessible
  name for screen readers, so names exist in the page's text even when they are not drawn.
- Room names move from tag components to floor decals drawn with the floor, so they cannot be covered by a tag.

## At the limits

- **Hires.** Hire is unavailable at 24 with the sentence "24 of 24 hired. Let one go first" and the request keeps
  its place. Today the relay (`introduce` in `mailbox.ts`) already refuses a new introduction with `too-many-hired`
  when the hires are full, which is stricter than the onboarding spec ("the request keeps its place"). The build
  brings the relay in line with the spec, with a test on both sides using the same constant.
- **Threads.** The queue from the temporary teammates change is the only answer. The office follows work and cannot
  hold it back, so it never refuses a thread. Standing desks are a safety net, and "+N waiting" is the chip. When a
  role's four extras are all taken, only that role queues.
- **Why not raise on demand.** Every limit is a number in `OFFICE_LIMITS` with a sign-off, so "no more desks" is a
  decision the owner made, not an accident of how many rooms were drawn.

## Camera and map

- Fit all computes a bounding box of everything built and frames it, reusing the reset-view code with a different
  target. The key listener ignores key presses while a text box has focus.
- The first-build glide is a one-time effect keyed by the build set: it fires when a place enters `built`, and a
  reload does not replay it. With reduced motion it jumps instead.
- The map is a plain 2D element drawn from the same layout table, not a second 3D scene. At 70 seats it draws one dot
  per seat of every built place (filled when taken), which keeps each pod readable and shows how full a block is
  before the camera goes there. It adds no colour of its own: a needs-you seat is not marked on the map, because the
  Threads panel, the lantern and the queue counter already carry that. It appears when any wing
  or pod exists and calls the same "move camera to place" function as the phone tap row.
- Camera limits (min and max distance) are derived from the bounding box so a bigger office keeps sensible limits.

## Layout from the 3D check

**These are the numbers of the 3D prototype the owner approved on 9 December (12 hires, six pods). They are the
starting point, and the UX designer's updated prototype (see the tasks) replaces the rows marked "grows".** The numbers the 3D prototype used (<https://claude.ai/artifact/XDbeNwgAsyqV3eDvACB5wc>), in room units, home office
x -14 to 14 and z -11 to 11. They go into the layout table as the first values and can change with the table.

| Place | Where | Notes |
| --- | --- | --- |
| Hires wing, block 1 | x 14 to 28, z -11 to 11 | desks facing north in columns x 16.2, 19.4, 22.6, 25.8 and rows z -7.5, -3, 1.5; a row of four appears at a time |
| Hires wing, block 2 (grows) | x 14 to 28, z -33 to -11 | behind block 1, doorway in their shared wall |
| Extras area (grows) | x 28 to 65, z -11 to 11, doorway in the wall to the wing | eight bays in two rows of four, each 9.3 wide and 11 deep, in the order Spec, Build, Review, QA, Release, UX, Generalist, Codex |
| Pod desks | bay centre plus (-1.7, -0.9), (1.7, -0.9), (-1.7, 2.3), (1.7, 2.3) | desks only for people who sit there; faint squares mark the free places |
| Standing desks | z 9.7, x -11.2 to -1.2 every 2.0, facing the front glass wall | each with a small leaning stool; walking code must treat them as obstacles |
| Walls | back and west walls solid, front and east walls and dividers glass | a solid wall on the camera side would hide the desks behind it |
| Park items (grows) | bench, three trees and flowers east of the home office | move once to x 68 and beyond, never back (the first drawing said x 58; the longer extras area pushes it) |

The default camera looks from the south-east, so an office that long runs across the screen. On a phone, Fit all
turns the camera a quarter turn so the long side runs down the screen and everyone stays readable.

## Where a second block goes

A second hires block is built behind the first (north), sharing the first block's west wall, with a doorway between
them, so the extras area east of block 1 and every built room keep their coordinates. The default camera looks from
the south-east, so the front and east walls of a block are glass, and block 2 sits behind block 1's glass front
rather than behind a solid wall. If the UX designer's 3D check shows block 2 hidden or the long shape confusing, the
fallback is a second wing north of the home office, still by adding space and never by moving it. The layout table
holds offsets, so either way is data. Extras pods stay in two rows of four bays (each 9.3 wide) for eight roles, so
the extras area reaches x 65 and the park items move once, to x 68 and beyond.

## Performance and the 70-person check

Desks, stools and chairs are instanced meshes (one draw call per kind), so a full office does not multiply draw
calls. Rings are sprites or instanced discs. Character drawing is the larger cost at 70 people: beyond 40 people on
screen, a character far from the camera drops its walking animation and extra detail (a level of detail), which
changes nothing the owner reads. The build is not accepted until a scripted full office (70 people,
every wing block, every pod and every standing desk) runs on the slowest computer the owner has and on a phone, with a frame-time budget written
into the task. This costs no tokens: everything is derived from the roster that already exists.

## Why this shape

- One layout table instead of scattered numbers keeps "where" in one place (single responsibility), and the 3D
  scene, the map, the seat order and the capacity all read from it, so they cannot disagree.
- Derived "built" state with one stored "kept" set is the smallest thing that gives "built when needed, kept once
  built" without a second source of truth.
- Label level as a pure function of a count is trivially testable; the timer lives at the edge.

## Risks and open points

- The compass of the wings was an assumption from a top-down sketch. Checked in the 3D prototype: east, away from the
  lake and the road. The layout table holds offsets, so a mirror would still be a data change, but none is needed.
- Remapping old wing desks changes where a few people sit once. It happens at the update and never again.
- Two wings of different jobs means two camera targets for the glide; the first-build glide picks the one that was
  just built.
- If a role is later added or removed, pods follow the roster's role list, not a constant of six or eight.
- Raising the hire limit to 24 before the wing is built is safe: the old 8-desk wings already draw more desks. It
  can ship first (see the order in the tasks) and its only visible effect is more teammates and the new sentence.
- Growth past 70 seats (more roles or a limit raised) changes the map, the camera range and the performance
  check, not the design. A third block or a ninth pod is a data change plus a new sign-off.
- `max_extras` changing from "in total" to "for each role" lets a default install hold up to 32 extras instead of
  4. That is intended and bounded by the fun wallet (extras use no tokens), but it is a behaviour change the
  release notes must say.
