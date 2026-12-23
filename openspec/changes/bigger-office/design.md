# Design: A bigger office that stays readable

For the developer. Product language is in `proposal.md` and the specs. Checked against `main` on 8 December,
after the hiring and temporary teammates specs (both merged, not yet built).

## Update 23 December: show reality, no caps

Checked against `main` (e644d58). **None of this change is built.** `places.ts` still has the 8 starting desks, the
4-desk new-hires area and wings of 8; `seats.ts` still numbers desks 0, 1, 2…; `Building.tsx` still draws wings of
8; `spread-labels.ts` only nudges tags apart; `thread-seating.ts` counts `DEFAULT_MAX_EXTRAS = 4` in total and
queues work past it ("working, no desk yet"); `HIRE_LIMITS = { hired: 12, waiting: 5 }` is read by the office
(`hire-desk.ts`) and by the relay (`mailbox.ts`, which refuses an introduction with `too-many-waiting` or
`too-many-hired`); `team/roster.yaml` says `max_extras: 4`. There is no hires wing, pod, label level, floor sign,
Fit all, map, tap row or count line. So the plan can still change without migrating anything but the seat book.

The principle of this update: **projects and threads are unlimited and a thread never stops for lack of a desk, so
every cap on seats, hires or extras only hides what is really happening.** The office draws everyone who works.
Numbers that remain are display choices (name levels, chips), never limits on work.

| Part | First version | Now | Why |
| --- | --- | --- | --- |
| Hires | 12 | no limit; blocks of 12 added as needed | The owner approves each hire; a count must not refuse one |
| Introductions | 5 waiting, refused beyond | always accepted and held (the relay keeps its own size and speed protection) | A refused introduction is lost work |
| Extras | 4 for each role, queue beyond | an extra for every working thread; `max_extras` is an optional owner switch | A queue shows "waiting" for a thread that is working |
| Pods | 6, four desks each | every role that can have extras (8 today), as many pods as needed | Pods follow people |
| Standing desks, "+N waiting", "nearly full" | present | removed | Nothing overflows, so nothing needs a safety net or a warning |
| Count | seats taken of capacity | one calm "N people at work" | Information, not a share of a limit |
| Name levels | 3 | 4 (crowd at 41+) | Any crowd stays readable |
| Growth | wings east, park moves once | additive growth path; nothing built moves | Growing twice must not move rooms built after the first |
| Proof | 50 people, then 70 | 200 people | Scales, rather than "fits" |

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

## Seats as a layout generated from the people

One pure function in core, shared by the server and the web app, turns the list of people into the list of places:
`layoutFor(people)`. There is no table of fixed slots to run out of.

| Place | Seats | Built when |
| --- | --- | --- |
| Home office (starting areas, hot desks) | the 8 starting desks, plus the role rooms' hot desks | always |
| Hires block *n* | 12 (3 rows of 4) | first hire needs it (block 1), and again each time the last block is full |
| Extras pod *n* of a role | 4 | the role's first extra that its room cannot seat, and again each time its pods are full |

- **Growth path.** Blocks and pods are placed by a fixed rule at the far end of what exists (a growth path), so adding
  people can only add places. A property test asserts it: for any list of people, adding one person never changes
  the position of any place that already existed. The coordinates of the first blocks and pods come from the
  approved prototype; the UX designer's update fixes the path for many blocks and pods (see the tasks).
- `places.ts` keeps `AreaId` but replaces `new-hires` and `wing` with `hires-block` and `pod:<role>`. Old slot
  numbers stay valid: a remembered desk 8 to 11 maps to a hires desk, so nobody moves after the update. Slots 12 and
  up in the old wings are remapped once, in a migration test with a real seat-book fixture, to the next free hires
  desk. The migration is the only place that knows the old numbering.
- Place ids are `hires:<n>`, `street:<role>` and `pod:<role>:<n>`, and seat ids are `<place id>:<index>`, not bare
  integers, because a pod's desks come and go and a bare number would mean different desks on different computers.
  The seat book stores the string.
- `buildState(seats)` returns which blocks, streets and pods exist. It is derived from the seat book, and the one
  stored fact is a small `built` list, written when a place is first used and never cleared ("kept once built").
  It is an **ordered list**, not a set, because a street's position is the order in which its role was first
  needed. When two computers disagree, the entry with the earlier stamp wins, so both converge on one order. The
  order of a street never changes after it is built.
- There is no capacity function and no limits module that caps people. The only constants are the size of a pod (4)
  and a block (12), which are shapes, not limits.

## The seat order

`seatThreads` gains one pure function, `pickSeat(person, taken, built)`, that walks the fixed order from the spec.
It is a table of rules, not nested conditions, so a new place type is one new row (open for extension, closed for
change). It always finds a seat: when every desk of a role's pods is taken it adds a pod. A person who needs the
owner and finds their role room full takes the room's least-recent quiet seat; the displaced person is re-run
through `pickSeat` and lands elsewhere, which keeps the "nobody else is moved" promise. Ties are broken by the
stable id, so two computers agree.

## Extras for every working thread

Today `seatThreads` hires an extra only while `hired < maxExtras`, then queues. The change removes the default
limit: an extra is hired for every thread whose role has nobody free, and extra names keep running ("Nova 2", "Nova
3"…) as `extraName` already does. `maxExtras` stays as an optional input: when the owner sets `max_extras` in the team
list it counts for each role (a count of the extras held for the same skill), zero still means never hire, and a
thread past it takes the existing "working, no desk yet" path. `parseMaxExtras` keeps its range; when the key is
absent the function returns `undefined`, which now means no limit, and `team/roster.yaml` loses its `max_extras: 4`
line (an explanatory comment stays). An owner who had the default line keeps it in their own copy, so the release
notes say once that extras are no longer limited unless the key is set. Fairness across projects needs nothing: no
thread waits.

The temporary teammates scenarios that say "four extras" and "the limit is reached" move to this rule, in the same
pull request as the change above (task 0.3).

## The people count

The server adds the number of people at work to the existing state projection (everyone shown at a seat), and the
Control tower shows it as one calm line. It is plain information: no ratio, no colour, no threshold. A late
window sees the same number from the same notes.

## Label levels

- A pure function `labelLevel(visibleCount, previous)` returns `full | name | ring | crowd`, with the thresholds 8,
  16 and 40 and a hold: the new level applies only after the count has stayed past the boundary for 2 seconds (a
  timer in the web layer, the function itself stays pure and takes the held count).
- "Visible" means a tag whose character is inside the camera frustum and larger than a few pixels. The count runs
  once per rendered frame batch, not per character, and reuses the projection `spread-labels.ts` already does.
- The maximum zoom distance is raised (the prototype uses 140 instead of 90) so one pod can fill the screen; with
  the old limit a busy street always showed about 12 people and full tags could never appear. The thresholds 8, 16
  and 40 are unchanged.
- Chip scope follows the on-screen width of the place: a pod narrower than about 100 pixels hands its chip to its
  street, and a street narrower than that hands it to the hall or to the whole office row; the rule is the same
  one level up, and the chips split again when zooming in. A pure function of widths, covered by tests.
- Pod floor signs give way to chips at the ring and crowd levels. Hovering a figure (a tap on a phone) shows its
  name and role at every level; clicking picks it.
- The crowd level draws no rings: people are plain figures, the chips carry the counts, and a hover or tap still names
  a person. Hires are counted per block ("Hires 12") because hires are not one role. A close-up of one pod is never in
  the crowd level, because the count is of what is on screen.
- Full tags for needs-you and the picked teammate bypass the level and render in a separate top layer.
- "Different from the people around" for project and cloud text is decided in `office-model`: a label shows a
  facet only when its value is not the value of the majority of visible tags. Pure, covered by tests.
- Rings use the role colours already used for rugs and pods (one palette module), and each ring has an accessible
  name for screen readers, so names exist in the page's text even when they are not drawn.
- Room names move from tag components to floor decals drawn with the floor, so they cannot be covered by a tag.

## Introductions, hires and the relay

- `HIRE_LIMITS` is removed. `hire-desk.ts` and the relay's `introduce` and `answer` stop returning `too-many-hired`
  and `too-many-waiting`; an introduction is always taken and held. The result type loses those two values, and the
  Hire card loses its "of 12" sentence.
- What the relay keeps is its protection of itself: the size of one introduction and a rate guard that answers
  "try again shortly" without dropping anything held. These are not teammate limits, and tests assert that a held
  request survives a flood.
- A long list of waiting introductions or hires is a display problem: the Hire card list and the Teammates view
  scroll, and the Threads panel already lists everyone. Paging, if ever needed, is its own change.
- **Threads never wait for a desk.** There is no waiting line, no "+N waiting" chip and no standing desks. The
  existing queue code stays only for the optional `max_extras` switch.

## Camera and map

- Fit all frames the **built places** (the union of their rectangles, centred on what is drawn), not a bounding
  box, which would include empty corners; it reuses the reset-view code with a different target. The key listener
  ignores key presses while a text box has focus. Camera limits (min and max distance) are derived from the built
  places, so any size of office keeps sensible limits and zooming all the way out shows exactly the whole office.
- The glide is a one-time effect keyed by the built list: it fires when the hires hall first enters it and when a
  street first enters it (a new role), not when a pod or a later block is added; the map outlines those instead. A
  reload does not replay it. With reduced motion it jumps instead.
- The map is a plain 2D element drawn from the same layout, not a second 3D scene. It draws one dot per seat of every
  built place (filled when taken), so each pod and block shows how busy it is. When a dot would be under 3 pixels,
  the place draws one filled bar of the same share. An outline shows what the camera is looking at. Clicking a pod
  moves the camera there, and the coloured tab at the left of a street goes to the whole street. It adds no colour
  of its own, because the Threads panel, the lantern and the queue counter already carry needs-you.
- The phone tap row (Home, Hires, Extras, Park, Fit all) calls the same "move camera to place" function. Hires
  frames the whole hall and Extras the whole set of streets, however much is built; Extras also opens a second row
  with a chip for each street. The long views take the quarter turn that shows the most.
- The people count excludes the owner: it counts teammates shown at a seat.

## Layout from the 3D check

The first prototype (<https://claude.ai/artifact/XDbeNwgAsyqV3eDvACB5wc>, approved on 9 December) fixed the home
office (x -14 to 14, z -11 to 11) and the first hires block. The growth drawing (section 31 of the Team Area
Threads design, with an interactive prototype at <https://claude.ai/artifact/5g3qiXxU6KXUvvEVsqt5Hh>, approved
23 December) replaces its extras area and answers how everything after block 1 grows. Coordinates, in the scene's
units, north is decreasing z:

- Hires block *n* (counting from 0): x 14+14n to 28+14n, z -11 to 11. Desk columns are +2.2, +5.4, +8.6 and +11.8
  from the block's west edge; rows z -7.5, -3 and 1.5, desks facing north. Open doorway between blocks.
- Garden walk: z -14 to -11 from x 10, 3 wide, paved, with a low hedge in front of the hall's solid back wall
  (the back wall stays as approved).
- Avenue: x 10 to 14 going north from z -11, 4 wide, paved.
- Street *k* (counting from 0, in the order each role was first needed): z -25-11k to -14-11k, 11 deep, opening
  onto the avenue through a door frame in the role's colour.
- Pod *j* of a street: x 14+7j to 21+7j, 7 wide; desks at (-1.7, -0.9), (1.7, -0.9), (-1.7, 2.3), (1.7, 2.3) from
  the pod centre. Two pods are exactly one hires block wide, so hall and streets line up.
- Ownership rule: every place owns its floor, its north wall and its east wall, and the first place in a row also
  owns its door. The next place only borrows a wall that already stands, so building never touches an old place.
  The property test (task 1.6) proves it, and also covers street order.
- Park items (benches, picnic table, flower beds, lake) live only in the lakeside park, west of the home office.
  The bench east of the office moves there once. Ordinary trees are a single fixed scattering over the lawn that
  gives way where something is built and is never moved or replanted.
- Back and west walls of a pod are solid, front and east walls and dividers glass (a solid wall on the camera
  side would hide the desks behind it). The prototype's standing desks and its "full" states are dropped.

Both directions stay clear of the lake (west) and the road (south). A long office runs across the default
south-east view, so on a phone Fit all, Hires and the street views take the quarter turn that shows the most.

What the drawing does not prove (stays in the checks): frame times (only draw calls were measured, because the
check ran in software), walking, the level of detail for far figures, and that extras first take a hot desk in their
role's home room, so pods fill a little later than in the picture.

## Performance and the 200-person check

Desks, stools and chairs are instanced meshes (one draw call per kind), so a big office does not multiply draw calls.
Floors, walls, rugs and posts of every built place are drawn as merged meshes (two draw calls in the prototype),
and people are one instanced mesh for each look (24 looks at most). The prototype counted 623 draw calls at Fit all
with 200 people and 264 close up, so the count grows with signs and labels, not with desks. Rings are sprites or
instanced discs. Character drawing is the larger cost with many people: beyond 40 people on
screen, a character far from the camera drops its walking animation and extra detail (a level of detail), which
changes nothing the owner reads. The build is not accepted until a scripted office of 200 people (many blocks and
pods) runs on the slowest computer the owner has and on a phone, with a frame-time budget written into the task.
This is a proof that it scales, not a maximum. It costs no tokens: everything is derived from the roster and the
sessions the office already keeps.

## Why this shape

- One layout function, generated from the people, keeps "where" in one place (single responsibility), and the 3D
  scene, the map, the seat order and the count all read from it, so they cannot disagree. Nothing in it can run out.
- Derived "built" state with one stored "kept" set is the smallest thing that gives "built when needed, kept once
  built" without a second source of truth.
- Label level as a pure function of a count is trivially testable; the timer lives at the edge.

## Risks and open points

- Unlimited extras mean unlimited extra *characters*: the drawing cost, the Threads panel and the Teammates view
  must scale. The level of detail, the crowd level and the scripted check cover the scene; the lists already scroll.
- `max_extras` stops having a default. An owner who copied the old default line keeps the cap (per role instead of
  in total); the release notes say so once.
- The relay now holds an unbounded number of introductions. Each is small and the relay keeps its size and rate
  protection; an owner who sees a flood lets them go or declines them from the card. If it ever becomes a storage
  problem it is a relay change, not a teammate limit.
- Remapping old wing desks changes where a few people sit once. It happens at the update and never again.
- If a role is later added or removed, pods follow the roster's role list, not a constant of eight.
- Raising the hire limit is no longer needed: removing it can ship first (see the order in the tasks), and today's
  8-desk wings already draw more desks.

