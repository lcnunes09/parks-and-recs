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

## What Changes

### Part 1: Where the office grows

- **The home office never moves.** The rooms the owner knows stay exactly where they are, and so do the lakeside
  park, the road and the picnic area. New space is added beside the home office, on the side away from the lake and the road, never inside it.
- **A hires wing for permanent teammates.** One quiet room with desks in rows of four, up to 12. It opens when
  the first teammate is hired, and the "New wing" sign that hangs at its door today becomes a real door. Every hire
  keeps their own desk for as long as they are hired.
- **An extras area with one pod per role.** Each pod has four desks and wears the colour of its role, so a seat
  tells the owner the role before any text is read. A role's pod appears when its first extra needs it, and shrinks
  desk by desk as extras leave.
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

- **Three levels, picked by how many name tags are on screen, never by hand.**
  Up to 8: full tags. 9 to 16: name only. 17 or more: a small ring in the role's colour for each person, with a
  count chip for each role in each place ("Builders 4" over a pod), shown when two or more share it.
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
  moves the camera when a room is clicked. Zoom keeps a limit in and out.
- **Phone.** A tap row with Home, Hires, Extras and Park moves the camera to that part. Names show as name only
  by default. Anything that needs the owner is still in the Threads panel, so nothing depends on finding a face.
- **Calm line at 90% full.** When 90% of the seats are taken, the Control tower says, for example, "Office 45 of 50 seats". It is
  information, not orange, with no sound and no badge.
- **Never dropped, never hidden.** When desks and standing desks are all taken, threads wait in line as already
  agreed, a count chip stays at the top of the office, and the Threads panel still lists everyone.

## Out of scope

- Any drawing or animation. The UX designer makes the 3D prototype and does the design check before anything
  visible is built (see the tasks). This change draws nothing.
- Changing the limits on hires (12) or on waiting requests (5).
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
- A full office of about 50 people must be checked on the slowest computer and on a phone before the build is
  ready.

## Sign-off points

- **How many extras at once.** The temporary teammates change allows **4 in total**. A plan to allow 4 per role
  would mean up to 24. Recommended: keep **4 in total** for now. The pods are drawn with four desks each, so
  raising the limit later changes one setting and needs no new building. With 4 in total the office holds at most 24 of its 30 seats
  (80%), so the calm line below would not show under today's limits; it matters once the limit is raised, where the
  office holds 50 seats.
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
