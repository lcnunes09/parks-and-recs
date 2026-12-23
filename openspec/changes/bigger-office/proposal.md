# Proposal: A bigger office that stays readable

## Why

The office is about to get much busier. Hired teammates (up to 12), temporary extras, tool agents and the cloud
crew all need a place, and today there is one home office with one new-hires area. A busy day already shows the
problem: about sixteen name tags on one screen, each a long pill with the same project and the same "In the cloud"
words, stacked on top of each other and covering the room names. The more people arrive, the less anyone can be
read.

This change makes room for people and keeps their names readable. It has four parts: where the office grows, who
sits where, how names are shown, and what happens when the office is full. It follows the approved drawings in
section 8 of the Team Area Threads design. It lands after the hiring spec (new agents join the office) and the
temporary teammates spec, which are already merged, and only touches them where they say where someone sits.

### Update, 23 December: the office shows what is really happening

The first version was sized for 50 seats and had limits: 12 hires, four extras, standing desks, a waiting line and
a "nearly full" line. Review showed what those limits do. Projects and threads are not limited, and a thread never
stops because the office has no free desk, so a limit does not stop any work. It only hides it: a thread that is
really working shows as "waiting", and the office tells the owner something untrue.

So the rule of this change is: **the office draws everyone who is really working, however many there are.** Seats,
wings and pods follow the people; the people never follow the seats. Any number the office shows is a way of
displaying a crowd (a name level, a count chip), never a limit on work. Nothing of the bigger office is built yet,
so the plan can change before any code does. What changes from the first version:

- **No cap on seats.** Every working thread gets a teammate and a seat. Wings and pods are added as the crowd grows.
- **No cap on hires, and no refusing introductions.** The owner still approves each hire on its card; the office
  and the relay never turn an introduction away because of a count.
- **A pod for every role that can have extras** (eight today), and a role with more than four extras gets another
  pod of its colour, then another, as needed.
- **No standing desks, no "nearly full" line, no "+N waiting" chip.** Without a limit there is nothing to overflow
  and nothing to wait for. The Control tower gets one calm count of people at work.
- **A fourth name level** so a very full screen stays readable, at any number of people.
- **A growth rule.** Space is only ever added at the far end; nothing built ever moves.
- **One place for the layout,** so seats, pods, map and camera all follow the same list of people.

### Update, 23 December (later): the approved growth drawing

The 3D drawing of the growth path (section 31 of the Team Area Threads design, with an interactive prototype) has
been checked and approved with all eleven choices as recommended. It settles where the office grows and what the
camera, map and phone do with a large office. This update folds those answers into the parts below. The rule that
there are no caps is unchanged: threads and projects stay unlimited, and the shapes below (a pod of four, a block
of twelve, the name levels) are ways of drawing a crowd, never limits.

## What Changes

### Part 1: Where the office grows

- **The home office never moves.** The rooms the owner knows stay exactly where they are, and so do the lakeside
  park, the road and the picnic area. New space is added beside the home office, on the side away from the lake and the road, never inside it.
- **A hires wing for permanent teammates.** One quiet room with desks in rows of four. It opens when the first
  teammate is hired, and the "New wing" sign that hangs at its door today becomes a real door. The wing grows one
  block of 12 desks (three rows of four) at a time, as many blocks as there are hires, each added at the far end so
  nothing built moves. Every hire keeps their own desk for as long as they are hired.
- **The hires hall grows east, in blocks of 12.** Block 2 goes east of block 1 with an open doorway between, and so
  on. Its back wall stays the solid leafy wall already approved, with a paved garden walk and a low hedge in front
  of it, so the first street is not hidden behind the wall.
- **One street for each role, joined by an avenue.** A 3-wide garden walk runs along the north side of the hall,
  and a 4-wide avenue goes north from the home office's north-east corner. Each role that can have extras gets its
  own street north of the walk, opening onto the avenue through a door frame in the role's colour, so a role is
  always one coloured row. Streets appear in the order each role was first needed (no gaps) and keep that order.
  A role added later gets the next street at the north end.
- **Pods of four along the street.** A pod has four desks and wears the colour of its role, so a seat tells the
  owner the role before any text is read. It is 7 wide, so two pods are exactly one hires block wide and the rows
  line up. A role's first pod appears when its first extra needs it; when the role has more extras than four, a
  further pod of the same colour is added east of the last, as many as needed. Pods shrink desk by desk as extras
  leave. Every role that can have extras gets a street (eight roles today, Generalist and Codex included).
- **Built when needed, kept once built, and building only adds.** A hires block, street or pod is only drawn once
  someone needs it. Each place owns its floor, its north wall and its east wall (and the first place in a row also
  its door), and the next place only borrows a wall that already stands, so adding one never touches an old one.
  Once built, places stay, so a quiet afternoon does not make the office rearrange itself. Desks inside come and go.
- **Park items stay in the lakeside park.** Benches, the picnic table, flower beds and the lake live only in the
  park west of the home office; the bench that stood east of the office moves there once, for good. Ordinary trees
  are one fixed scattering over the lawn that gives way where something is built; no tree is ever moved or
  replanted.

### Part 2: Who sits where

Seats are given in a fixed order, so the same crowd always sits the same way:

1. A thread that needs the owner always gets a seat in the room for its role, even if a quiet teammate has to move.
2. Regular teammates keep their own desks.
3. Hires go to the hires wing.
4. Extras take a free hot desk in their role's home room, then a desk in one of their role's pods (on the role's
   street), adding a pod when all are taken, and the role's street when it has none.

There is always a next desk, so nobody is left without one.

### Part 3: Names that stay readable

- **Four levels, picked by how many name tags are on screen, never by hand.**
  Up to 8: full tags. 9 to 16: name only. 17 to 40: a small ring in the role's colour for each person, with a
  count chip for each role in each place ("Builders 4" over a pod), shown when two or more share it. 41 or more:
  the chips only, plus full tags for anyone who needs the owner and the picked teammate; the rings come back as
  soon as zooming in leaves 40 or fewer people on screen. The thresholds stay 8, 16 and 40, and zooming in far
  enough shows a single pod with full tags.
- **Chips move up when pods are tiny.** When a pod is narrower than about 100 pixels on screen, its chip moves to
  the whole street (and to the whole hall: "Builders 40", "Hires 36") and splits again as the owner zooms in, so
  chips never pile on top of each other. Pod floor signs give way to chips at the ring and crowd levels.
- **Hover or tap names anyone.** At every level, hovering a figure (a tap on a phone) shows its name and role.
- **Always full.** Anyone who needs the owner, and the teammate the owner has picked, keep a full tag with the
  orange "Needs your OK" bubble, drawn on top of everyone else.
- **Fewer repeated words.** The project and "In the cloud" are shown on a tag only when they differ from the
  people around it. They stay on the card and in the Threads panel.
- **Room names become floor signs,** so people and room names never fight for the same space.
- **Zoom still matters.** The level follows how big people look on screen, so zooming in brings the fuller tags
  back.

### Part 4: Finding your way, and when it is full

- **Camera.** The opening view still frames the home office. The camera glides on its own only when the hires
  hall first opens and when a new street first appears (a new role), never for each new pod or block; the map
  outlines those instead. With reduced motion it jumps. A **Fit all** button (and the key F) frames the places that
  are built, not the empty corners of a bounding box. A small map appears once a wing exists and moves the camera
  when a pod is clicked (the coloured tab at a street's left goes to the whole street); on the map every seat is a
  dot, filled when taken, becoming one filled bar of the same share when a dot would be under 3 pixels, and an
  outline shows what the camera is looking at. The map adds no colour of its own. Zoom keeps a limit in and out,
  taken from the size of what is built, and the closest zoom is close enough for one pod to fill the screen.
- **Phone.** There is no map. A tap row with Home, Hires, Extras, Park and Fit all moves the camera to that part;
  Extras opens a second row with a chip for each street. The long views take the quarter turn that shows the
  most. Names show as name only by default. Anything that needs the owner is still in the Threads panel, so
  nothing depends on finding a face.
- **A calm count.** The Control tower shows one line such as "63 people at work", counting every teammate shown at
  a seat (not the owner). It is information, not orange, with no sound and no badge, and it is not a limit.
- **Never dropped, never hidden, never held back.** Every working thread has a teammate and a seat. The Threads
  panel lists everyone, whatever the 3D office shows. If the owner chooses to cap extras in the team list (see the
  sign-off points), threads past the cap keep showing as working, with the existing "no desk yet" wording.

## Out of scope

- Any drawing or animation. The UX designer makes the 3D prototype and does the design check before anything
  visible is built (see the tasks). This change draws nothing.
- Changing the eight work roles, or the rule that a hire is not a work role.
- Raising any token budget. A hire still has no fun allowance unless switched on, the shared growth pool stays
  5,000 a day and the monthly cap on the fun key stays as it is, whatever the number of teammates. Extras use no tokens.
- Any limit on projects, threads or teammates. The only numbers left are display choices (name levels, chips).
- Changing what the Threads panel, the Board or the Teammates view show.
- Rooms for the owner's other projects, or anything outside the office building.
- Spending any language-model tokens. Seats and tags are drawn from the list of people the office already keeps.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: the hires wing in blocks, extras pods without a cap, label levels, floor signs, camera and map,
  the phone tap row, and the calm count of people.
- `agent-state`: the seat order, and extras for every working thread.
- `agent-onboarding`: no limit on hires and no refused introductions.

## Impact

- The seating table becomes a layout that is generated from the list of people (wing blocks, pods) and only ever
  grows at its far end; the 3D scene builds a block or pod on first need and draws many identical desks cheaply;
  the label layer picks a level from the visible count; the camera gains Fit all, a glide, a map and a phone tap
  row; the Control tower gains one line.
- The extras limit stops being a default (the team-list key `max_extras` becomes an optional switch), and the hire
  and waiting-request limits are removed from the office and the relay together.
- No data leaves any computer, no new dependency, no new events. The same seat is shown on every computer the
  owner uses.
- A scripted office of 200 people (many blocks and pods) must be checked on the slowest computer and on a phone
  before the build is ready. That is a proof that it scales, not a maximum. Drawing cost must grow with what is on
  screen, not with the size of the office.
- The hire rules live in the hiring change (`new-agents-join-office`), which must be archived before this one.

## Sign-off points

Earlier decisions that stand: two new places (hires and extras) rather than one annex; the hires wing and extras
area east of the home office, away from the lake and the road; label levels chosen by count, not by hand; the
owner's 4 extras for each role is no longer a limit but the size of one pod.

For the owner to decide (recommendation first):

1. **Show reality, no cap on work.** Recommended: every working thread gets a teammate and a seat, with no limit
   on extras, hires or seats. Alternative: keep limits and show the overflow as waiting, which is what hides the real work.
2. **Hires and introductions.** Recommended: no limit on hires, and the relay and the office always accept an
   introduction and hold it until the owner decides; the Hire card list scrolls. Alternative: a soft number that only
   changes how the list is displayed.
3. **`max_extras` in the team list.** Recommended: stays as an optional switch the owner can set (unset means no
   limit; 0 still means never hire extras), per role, and the default line is removed. Alternative: remove the
   setting; the owner then has no way to stop extras at all.
4. **Seats grow without end.** Recommended: new blocks and pods are added at the far end by one growth path (the
   hall east, a street for each role north), and the park items live only in the lakeside park. Alternative: wrap
   into a second building (more work, and a camera jump). Settled by the approved drawing.
5. **No standing desks and no "nearly full" line.** Recommended: remove both, and show one calm count of people
   at work. Alternative: keep standing desks as an early overflow area, which would again imply a limit.
6. **A fourth name level at 41 people, chips only.** Recommended: yes. Alternative: three levels, so a crowd is
   a pile of rings.
7. **Proving it at 200 people.** Recommended: a scripted office of 200 on the slowest computer and a phone before
   the build is ready. Alternative: 100, which proves less.

Settled by the approved drawing (recommended answer in each case): hall east and a street for each role north, in
the order each role was first needed; pods 7 wide; park items only in the lakeside park and trees that give way;
chips move up to the street or hall when pods are tiny; name thresholds stay 8, 16 and 40 with a closer maximum
zoom; the map draws a dot for each seat, a bar when dots are tiny, and an outline of the view; on a phone the long
views take a quarter turn and Extras opens street chips; the hall keeps its solid back wall with a garden walk and
hedge in front; the camera glides only for the hall's first opening and for a new street; the people count
excludes the owner.
