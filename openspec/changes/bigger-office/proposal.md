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

### Update, 23 December: sized for many more agents

The first version was sized for 50 seats. Since then the team has kept growing and will keep growing: teammates
are hired from the Hire card, threads can suggest a specific new teammate, each role can have extras, and several
cloud projects feed the same office. Nothing of the bigger office is built yet (the seating table, the places and
the name tags still follow the old small-office rules), so this update changes the plan before any code does. The
points that grow:

- **More hires.** The most hired teammates goes from 12 to 24, and the hires wing grows in blocks of 12 desks
  instead of stopping at 12.
- **A pod for every role that can have extras.** Today that is eight, not six: the six work roles plus Generalist
  and Codex, which also get extras. The office then holds 70 seats, and the calm line shows from 63.
- **A fourth name level** for a very full screen, so 40 or more people stay readable.
- **A growth rule.** Nothing already built ever moves when the office grows; new space is added at the far end.
- **A clear answer at the limit,** in words, for hires and for threads.
- **One place for the numbers,** so changing a limit later changes seats, pods, the map and the calm line together.

## What Changes

### Part 1: Where the office grows

- **The home office never moves.** The rooms the owner knows stay exactly where they are, and so do the lakeside
  park, the road and the picnic area. New space is added beside the home office, on the side away from the lake and the road, never inside it.
- **A hires wing for permanent teammates.** One quiet room with desks in rows of four, up to 24. It opens when
  the first teammate is hired, and the "New wing" sign that hangs at its door today becomes a real door. The wing
  grows one block of 12 desks (three rows of four) at a time: a second block is built when the 13th teammate is
  hired, on the far side of the first, so nothing already built moves. Every hire keeps their own desk for as long
  as they are hired.
- **An extras area with one pod per role that can have extras.** Today that is eight roles. Each pod has four desks
  and wears the colour of its role, so a seat tells the owner the role before any text is read. A role's pod
  appears when its first extra needs it, and shrinks desk by desk as extras leave. A role added later gets its pod
  the same way.
- **Standing desks.** Six standing desks along a wall take anyone who has no desk left, before anyone has to wait.
- **Built when needed, kept once built.** A wing or pod is only drawn once someone needs it. Once its walls are
  built they stay, so a quiet afternoon does not make the office rearrange itself. Desks inside come and go.

### Part 2: Who sits where

Seats are given in a fixed order, so the same crowd always sits the same way:

1. A thread that needs the owner always gets a seat in the room for its role, even if a quiet teammate has to move.
2. Regular teammates keep their own desks.
3. Hires go to the hires wing.
4. Extras take a free hot desk in their role's home room, then a desk in their role's pod, then a standing desk.
5. When even the standing desks are taken, the waiting line from the temporary teammates change takes over.

### Part 3: Names that stay readable

- **Four levels, picked by how many name tags are on screen, never by hand.**
  Up to 8: full tags. 9 to 16: name only. 17 to 40: a small ring in the role's colour for each person, with a
  count chip for each role in each place ("Builders 4" over a pod), shown when two or more share it. 41 or more:
  the chips only, plus full tags for anyone who needs the owner and the picked teammate; the rings come back as
  soon as zooming in leaves 40 or fewer people on screen.
- **Always full.** Anyone who needs the owner, and the teammate the owner has picked, keep a full tag with the
  orange "Needs your OK" bubble, drawn on top of everyone else.
- **Fewer repeated words.** The project and "In the cloud" are shown on a tag only when they differ from the
  people around it. They stay on the card and in the Threads panel.
- **Room names become floor signs,** so people and room names never fight for the same space.
- **Zoom still matters.** The level follows how big people look on screen, so zooming in brings the fuller tags
  back.

### Part 4: Finding your way, and when it is full

- **Camera.** The opening view still frames the home office. When a wing opens, the camera glides there once. A
  **Fit all** button (and the key F) shows the whole office at any time. A small map appears once a wing exists and
  moves the camera when a room is clicked; on the map every seat is a dot, filled when taken, so the owner can see
  how full each part is before going there. Zoom keeps a limit in and out.
- **Phone.** A tap row with Home, Hires, Extras and Park moves the camera to that part. Names show as name only
  by default. Anything that needs the owner is still in the Threads panel, so nothing depends on finding a face.
- **Calm line at 90% full.** When 90% of the seats are taken, the Control tower says, for example, "Office 63 of 70 seats". It is
  information, not orange, with no sound and no badge.
- **At a limit, say so in words.** When 24 teammates are hired, Hire on a waiting card is unavailable and says
  "24 of 24 hired. Let one go first"; the request keeps its place. When a role has four extras, the fifth thread of
  that role waits in line as already agreed. The office never says "no more desks" to a thread, because it only
  follows work and cannot hold it back.
- **Never dropped, never hidden.** When desks and standing desks are all taken, threads wait in line as already
  agreed, a count chip stays at the top of the office, and the Threads panel still lists everyone.

## Out of scope

- Any drawing or animation. The UX designer makes the 3D prototype and does the design check before anything
  visible is built (see the tasks). This change draws nothing.
- Changing the limit on waiting requests (5), the eight work roles, or the rule that a hire is not a work role.
- Raising any token budget. A hire still has no fun allowance unless switched on, the shared growth pool stays
  5,000 a day and the monthly cap on the fun key stays as it is, whatever the number of teammates.
- A hard ceiling beyond 24 hires and four extras for each role. Going past them later is one number in one place
  (see the design) and needs its own sign-off.
- Changing what the Threads panel, the Board or the Teammates view show.
- Rooms for the owner's other projects, or anything outside the office building.
- Spending any language-model tokens. Seats and tags are drawn from the list of people the office already keeps.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: the hires wing and extras pods, standing desks, label levels, floor signs, camera and map, the
  phone tap row, and the calm full-office line.
- `agent-state`: the seat order, including where an extra sits when its role's home room is full.

## Impact

- The seating table gains places (wing, pods, standing desks) and an order; the 3D scene builds a wing or pod on
  first need and draws many identical desks cheaply; the label layer picks a level from the visible count; the
  camera gains Fit all, a glide, a map and a phone tap row; the Control tower gains one line.
- No data leaves any computer, no new dependency, no new events. The same seat is shown on every computer the
  owner uses.
- A full office of 70 people (every wing block, every pod, every standing desk) must be checked on the slowest
  computer and on a phone before the build is ready. Drawing cost must grow with what is on screen, not with the
  size of the office.
- The hire limit lives in the hiring change (`new-agents-join-office`), which also sets it on the relay. That
  change must be archived before this one, and the limit changes in both the office and the relay together.
- The team-list setting `max_extras` changes meaning from "in total" to "for each role". The default stays 4, and an
  owner who set it lower keeps a lower limit; the notes of the release that carries it say so.

## Sign-off points

- **How many extras at once.** Decided by the owner: **4 for each role**, so up to 32 extras with eight roles (the temporary
  teammates change allows 4 in total today, so its limit changes in this change, see the design). The pods hold four desks
  each, so the limit needs no new building. The office holds 70 seats, and the calm line shows from 63.
- **Two new places, not one big annex.** Approved in the design. Hires and extras have different jobs and a
  different pace.
- **Where the wings go.** Checked in the 3D prototype: the hires wing sits east of the home office and the extras
  area continues east of the wing, away from the lake (west) and the road (south), the same direction the old wings
  grew. Nothing needs to mirror. The park items that stood east of the home office (a bench, three trees and some
  flowers) move once to the new east end.
- **Label levels at 8 and 16, chosen by count.** Approved in the design. Alternative: a manual "compact names"
  switch, which the owner would have to manage.
- **Six standing desks.** Approved in the design. Alternative: none, so the waiting line starts sooner.
- **Calm line at 90%.** Approved in the design; the percentage can change.

### Added on 23 December (for the owner to decide)

1. **How many hired teammates.** Recommended: **24**. Alternatives: keep 12 (the wing never needs a second block),
   or 48 (four blocks; the Threads and Board lists would need paging, which is another change).
2. **What `max_extras` means.** Recommended: **for each role**, same default (4), same key. Alternative: a new
   key for each role and the old key kept as a total. Costs a second setting and two rules that can disagree.
3. **Pods for Generalist and Codex.** Recommended: **yes, a pod each**, so every role that can have extras sits
   in a pod. Alternative: they use standing desks only, which fills the six standing desks fast on a busy day.
4. **A fourth name level at 41 people.** Recommended: **yes**. Alternative: three levels, with 60 rings on a
   screen that can be zoomed out to the whole office.
5. **Where a second hires block goes.** Recommended: **behind the first, on the far side from the camera's
   front** (north), so the extras area and everything already built stay where they are. Alternative: continue
   east and push the extras area further east, which moves built rooms and is ruled out by "built things never
   move". The UX designer's 3D check confirms the choice before any building.
6. **Standing desks.** Recommended: **keep six**. At 70 seats they are a safety net for a busy hour, not a
   room. Alternative: twelve, which postpones the waiting line a little and takes more wall.
