# Design: A bigger office that stays readable

For the developer. Product language is in `proposal.md` and the specs. Checked against `main` on 8 December,
after the hiring and temporary teammates specs (both merged, not yet built).

## What exists on main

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
| Hires wing | 12 (rows of 4) | first hire |
| Extras pod, one per role (6 roles) | 4 each | first extra of that role needs a seat the role room cannot give |
| Standing desks | 6, along a wall of the home office | always |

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
to count per role (one change in `thread-seating.ts` and the temporary teammates scenarios that say "four extras",
landed first or together). A pod is always built with four desks, and pod size and the limit are separate constants,
so the pods already fit. A test asserts that the pod size is at least the largest per-role limit the setting allows.

## Seat count and the calm line

`seatCapacity(limits)` = home desks + hires limit + pod desks that the extras limit can fill + standing desks.
With 4 extras for each role the capacity is 50 (8 home desks, 12 hires, 24 pod desks and 6 standing desks) and the
line shows from 45. (Had the limit stayed 4 in total, capacity would be 30 with at most 24 taken, and the line could
never show.) The server adds
the count to the existing state projection; the web app shows the line when `taken / capacity >= 0.9`. The ratio
is a constant next to the capacity function.

## Label levels

- A pure function `labelLevel(visibleCount, previous)` returns `full | name | ring`, with the thresholds 8 and 16
  and a hold: the new level applies only after the count has stayed past the boundary for 2 seconds (a timer in the
  web layer, the function itself stays pure and takes the held count). Prevents flicker while people walk.
- "Visible" means a tag whose character is inside the camera frustum and larger than a few pixels. The count runs
  once per rendered frame batch, not per character, and reuses the projection `spread-labels.ts` already does.
- Full tags for needs-you and the picked teammate bypass the level and render in a separate top layer.
- "Different from the people around" for project and cloud text is decided in `office-model`: a label shows a
  facet only when its value is not the value of the majority of visible tags. Pure, covered by tests.
- Rings use the role colours already used for rugs and pods (one palette module), and each ring has an accessible
  name for screen readers, so names exist in the page's text even when they are not drawn.
- Room names move from tag components to floor decals drawn with the floor, so they cannot be covered by a tag.

## Camera and map

- Fit all computes a bounding box of everything built and frames it, reusing the reset-view code with a different
  target. The key listener ignores key presses while a text box has focus.
- The first-build glide is a one-time effect keyed by the build set: it fires when a place enters `built`, and a
  reload does not replay it. With reduced motion it jumps instead.
- The map is a plain 2D element drawn from the same layout table, not a second 3D scene. It appears when any wing
  or pod exists and calls the same "move camera to place" function as the phone tap row.
- Camera limits (min and max distance) are derived from the bounding box so a bigger office keeps sensible limits.

## Layout from the 3D check

The numbers the 3D prototype used (<https://claude.ai/artifact/XDbeNwgAsyqV3eDvACB5wc>), in room units, home office
x -14 to 14 and z -11 to 11. They go into the layout table as the first values and can change with the table.

| Place | Where | Notes |
| --- | --- | --- |
| Hires wing | x 14 to 28, z -11 to 11 | desks facing north in columns x 16.2, 19.4, 22.6, 25.8 and rows z -7.5, -3, 1.5; a row of four appears at a time |
| Extras area | x 28 to 56, z -11 to 11, doorway in the wall to the wing | six bays in two rows of three, each 9.3 wide and 11 deep, in the order Spec, Build, Review, QA, Release, UX |
| Pod desks | bay centre plus (-1.7, -0.9), (1.7, -0.9), (-1.7, 2.3), (1.7, 2.3) | desks only for people who sit there; faint squares mark the free places |
| Standing desks | z 9.7, x -11.2 to -1.2 every 2.0, facing the front glass wall | each with a small leaning stool; walking code must treat them as obstacles |
| Walls | back and west walls solid, front and east walls and dividers glass | a solid wall on the camera side would hide the desks behind it |
| Park items | bench, three trees and flowers east of the home office | move once to x 58 and beyond, never back |

The default camera looks from the south-east, so an office that long runs across the screen. On a phone, Fit all
turns the camera a quarter turn so the long side runs down the screen and everyone stays readable.

## Performance and the 50-person check

Desks, stools and chairs are instanced meshes (one draw call per kind), so a full office does not multiply draw
calls. Rings are sprites or instanced discs. The build is not accepted until a scripted full office (50 people,
every wing and pod) runs on the slowest computer the owner has and on a phone, with a frame-time budget written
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
- If a role is later added or removed, pods follow the roster's role list, not a constant of six.
