# Spec Delta

## MODIFIED Requirements

### Requirement: The office grows with the team
Hired teammates SHALL sit in a hires hall east of the home office, away from the lake and the road, in rows of four
desks, in blocks of 12. The hall SHALL be built at the first hire and a further block, east of the last with an open
doorway between, whenever the last one is full, with no upper number. Its back wall SHALL be solid, with a paved
garden walk and a low hedge in front of it. Built blocks stay, and a hire's desk SHALL never move while they are hired.

#### Scenario: A new hire
- **WHEN** the first teammate is hired and the office has no hires wing
- **THEN** the hires wing is built beside the home office with one row of four desks, the new teammate sits in it,
  and nobody in the home office has moved

#### Scenario: A new wing
- **WHEN** the wing's row is full and another teammate is hired
- **THEN** a second row of four desks appears in the same block and the new teammate sits there

#### Scenario: A new block
- **WHEN** a block of 12 desks is full and another teammate is hired
- **THEN** a further block is built at the far end, the new teammate sits in it, and nothing built has moved

#### Scenario: A hire is let go
- **WHEN** a hired teammate is let go
- **THEN** their desk is free, the walls stay, and nobody else's desk moves

## ADDED Requirements

### Requirement: A street with pods for each role
Extras SHALL sit in four-desk pods in the colour of their role, on a street of that role north of the hires hall's
garden walk and joined to the home office by a paved avenue. A street SHALL be built when its role's first extra
needs a pod, in the order the roles were first needed, and SHALL keep that order. A further pod SHALL be built east
of the last whenever a role's pods are full, with no upper number. A pod is seven wide, so two pods are one hires
block wide.

#### Scenario: The first Builder extra
- **WHEN** a Builder extra is seated and every hot desk in the Build room is taken
- **THEN** a Builder street in the Builder colour opens onto the avenue, a Builder pod is built on it and the extra
  sits in it

#### Scenario: A second role
- **WHEN** a Reviewer extra needs a pod after the Builder street exists
- **THEN** the Reviewer street is built north of the Builder street and the Builder street has not moved

#### Scenario: More Builders than one pod holds
- **WHEN** a fifth Builder extra is seated and the Builder pod's four desks are taken
- **THEN** a second Builder pod in the same colour is built east of the first and the extra sits in it

#### Scenario: A pod shrinks
- **WHEN** the last extra of a pod leaves
- **THEN** its desks go away one by one and the empty pod's walls stay

#### Scenario: A Codex extra
- **WHEN** a Codex extra is seated and every hot desk of Codex is taken
- **THEN** a Codex street and pod are built, like any other role's

#### Scenario: A quiet office
- **WHEN** no extra has ever needed a pod
- **THEN** no street, avenue or garden walk is drawn

### Requirement: Everyone who is working is shown
The office SHALL show every thread that is working as a person at a seat, however many there are, and SHALL NOT
show a working thread as waiting because of a count of desks, teammates or hires. Seats, wing blocks and pods SHALL
be built to follow the people, and the people SHALL NOT be limited by the seats.

#### Scenario: A very busy day
- **WHEN** sixty threads are working across several projects
- **THEN** sixty people sit at seats, and no thread is shown as waiting for a desk

#### Scenario: One more thread
- **WHEN** every built seat is taken and another thread starts working
- **THEN** a seat is built for it and it sits there

#### Scenario: The owner chose a limit
- **WHEN** the owner has set a limit on extras in the team list and a thread is past it
- **THEN** the thread is shown as working with the existing "no desk yet" wording, never as paused

### Requirement: Growing never moves what is built
When the office grows, new space SHALL be added at the far end of what exists. A room, wall, pod, street, sign, door
or park item already built SHALL NOT move or change size, and the home office SHALL stay exactly where it is. Each
place SHALL own its floor and its north and east walls, so a new place only borrows walls that already stand.

#### Scenario: A pod after a second block
- **WHEN** a second hires block is built after the Builder pod
- **THEN** the Builder pod, its street and the camera's opening view are where they were

#### Scenario: A role is added later
- **WHEN** a ninth role can have extras
- **THEN** its street is added at the north end and nothing built moves

### Requirement: Park items stay in the park
Benches, the picnic table, flower beds and the lake SHALL stay in the lakeside park west of the home office, and
SHALL NOT be drawn on the lawn where the office grows. Ordinary trees SHALL be one fixed scattering over the lawn,
SHALL give way where something is built, and SHALL never be moved or replanted.

#### Scenario: A street is built over trees
- **WHEN** a street is built where trees stood
- **THEN** those trees are gone and every other tree stands where it stood

#### Scenario: The park
- **WHEN** the office has grown to many blocks and streets
- **THEN** the benches, table, flowers and lake are where they were, in the lakeside park

### Requirement: Names that stay readable
Each person's name tag SHALL be shown at one of four levels, chosen by how many tags are on screen and never set
by hand: full (up to 8 tags), name only (9 to 16), ring (17 to 40) or crowd (41 or more). The level SHALL follow how
big people look on screen, so zooming in brings fuller tags back. There SHALL be no limit on the number of people.

#### Scenario: A small crowd
- **WHEN** seven people are on screen
- **THEN** every tag is full

#### Scenario: Zooming in
- **WHEN** the owner zooms in until only eight people are on screen
- **THEN** the tags are full again

#### Scenario: A very full screen
- **WHEN** sixty people are on screen
- **THEN** the level is crowd, and zooming in until forty or fewer are on screen brings the rings back

#### Scenario: The level does not flicker
- **WHEN** the count of people on screen moves back and forth across a boundary within a couple of seconds
- **THEN** the level changes once the new count has held, not on every step

### Requirement: What each tag level shows
At the full level a tag SHALL show what the office shows today, minus repeated words. At the name-only level a tag
SHALL show only a colour dot, the name and a cloud sign when the thread runs in the cloud. At the ring level each
person SHALL be a ring in their role's colour with no text, with a chip counting each role in each place when two
or more share it. At the crowd level only the chips SHALL show. At every level a person's name and role SHALL show
on hover, tap or when they are picked.

#### Scenario: A busy day
- **WHEN** fourteen people are on screen
- **THEN** every tag shows only a dot and a name, and a cloud sign where it applies

#### Scenario: A crowd
- **WHEN** twenty people are on screen
- **THEN** people are rings in their role's colour, a chip such as "Builders 4" counts the Builders in each place,
  and a person's name shows when the owner hovers or taps them

#### Scenario: A full office at a glance
- **WHEN** sixty people are on screen and the pods are big enough on screen
- **THEN** only the chips show, such as "Builders 9" over their pods and "Hires 18" over the hires wing, and anyone
  who needs the owner shows a full tag on top

#### Scenario: A figure with no tag
- **WHEN** the owner hovers a plain figure (or taps it on a phone) at the crowd level
- **THEN** its name and role show

### Requirement: Chips stay apart when pods are small
When a pod is narrower than about 100 pixels on screen, its chip SHALL move to the whole street (and the hires chip
to the whole hall) and SHALL split again when the owner zooms in. Pod floor signs SHALL give way to chips at the
ring and crowd levels. The closest zoom SHALL let one pod fill the screen.

#### Scenario: Tiny pods
- **WHEN** the whole office is in view and a pod is narrower than about 100 pixels
- **THEN** one chip covers a whole street ("Builders 40") and one covers the hall ("Hires 36"), and they split into
  a chip for each pod as the owner zooms in

### Requirement: Who needs you is always readable
A person whose thread needs the owner, and the teammate the owner has picked, SHALL keep a full tag at every level,
with the orange "Needs your OK" bubble where it applies, and SHALL be drawn on top of other tags.

#### Scenario: Needs you in a crowd
- **WHEN** twenty people are on screen and two of them need the owner
- **THEN** those two show full tags on top, and the rest are rings

#### Scenario: A picked teammate
- **WHEN** the owner picks a teammate while tags are at the crowd level
- **THEN** that teammate shows a full tag until the owner picks someone else or nobody

### Requirement: Fewer repeated words on a tag
A full tag SHALL show a person's project and where they run only when these differ from the people around them.
The same facts SHALL remain on the person's card and in the Threads panel.

#### Scenario: Everyone shares the project
- **WHEN** six cloud threads on one project are on screen
- **THEN** their tags show only names, and the card of each still names the project and the cloud

#### Scenario: One different person
- **WHEN** one of those six runs on another project
- **THEN** that tag shows its project

### Requirement: Room names are floor signs
Room names SHALL be drawn as signs on the floor, never in the layer of the people's tags, so a tag never hides a room
name and a room name never takes the place of a tag.

#### Scenario: A crowd in the café
- **WHEN** many people stand in the café
- **THEN** the café's floor sign stays readable

### Requirement: See the whole office
The camera SHALL open on the home office, as today. A **Fit all** button, also on the key F, SHALL frame the places
that are built (not the empty corners around them), and the camera SHALL glide on its own only when the hires hall
is first built and when a street is first built, never for a further pod or block. Zoom SHALL keep a limit in and
out taken from the built places. Reset view SHALL return to the start.

#### Scenario: Fit all
- **WHEN** the owner presses F with a wing built
- **THEN** the camera shows the home office and the wing together

#### Scenario: The wing opens
- **WHEN** the first hire opens the hires wing
- **THEN** the camera glides once to show it, and does not glide again for the second hire

#### Scenario: A new street and a new pod
- **WHEN** a role gets its first street, and later one of its pods is added
- **THEN** the camera glides once for the street and not for the pod, and the map outlines the new pod

#### Scenario: A big office
- **WHEN** the owner presses F with many blocks and pods built
- **THEN** the camera shows all of it, zoom out stops at that view, and the map still shows every place

#### Scenario: No wing yet
- **WHEN** no wing has been built
- **THEN** no map is shown

#### Scenario: Typing in a text box
- **WHEN** the owner presses F while typing in a text box
- **THEN** the key types a letter and the camera does not move

#### Scenario: Reduced motion
- **WHEN** the system is set to reduce motion and a wing opens
- **THEN** the camera moves to it without gliding

### Requirement: A map of the whole office
Once any wing exists, a small map SHALL show every seat as a dot, an outline of what the camera is looking at, and
SHALL move the camera to a pod when the owner picks it, or to a whole street when the owner picks its tab. When a
dot would be under 3 pixels, the place SHALL show one filled bar of the same share instead.

#### Scenario: The map
- **WHEN** a wing exists and the owner picks the hires wing on the map
- **THEN** the camera moves there

#### Scenario: The map shows how busy a place is
- **WHEN** the Builder pod has three of four desks taken
- **THEN** the map shows three filled dots and one empty dot there

#### Scenario: Dots too small
- **WHEN** a place is so small on the map that a dot would be under 3 pixels
- **THEN** the place shows one filled bar of the same share instead

### Requirement: Find your way on a phone
On a phone the office SHALL show a tap row with Home, Hires, Extras, Park and Fit all, each moving the camera to
that part, however much is built there. Extras SHALL open a second row with a chip for each street. There SHALL be
no map on a phone, names SHALL show at the name-only level by default, and everything that needs the owner SHALL
stay in the Threads panel.

#### Scenario: A long view
- **WHEN** the owner taps Fit all, Hires or a street chip
- **THEN** the camera takes the quarter turn that shows the most

#### Scenario: Go to the hires wing
- **WHEN** the owner taps Hires
- **THEN** the camera shows the hires wing

#### Scenario: Go to a street
- **WHEN** the owner taps Extras and then the Reviewers chip
- **THEN** the camera shows the Reviewer street

#### Scenario: Wing not built
- **WHEN** no hire exists and the owner looks at the tap row
- **THEN** Hires and Extras are not offered

### Requirement: The Control tower counts people at work
The Control tower SHALL show one calm line with the number of people at work, such as "63 people at work", counting
every teammate shown at a seat and not the owner. The line
SHALL be information only: not orange, with no sound, no badge and no count in the tab, and it SHALL NOT be shown as
a share of any limit.

#### Scenario: A busy office
- **WHEN** sixty-three people are at work
- **THEN** the Control tower shows "63 people at work" in calm grey

#### Scenario: A quiet office
- **WHEN** nobody but the home team is at work
- **THEN** the line shows the number, or is left out, and nothing alarming is shown

### Requirement: A big office still works
However many people are at work, the office SHALL stay usable on an ordinary computer and on a phone, and SHALL
spend no language-model tokens.

#### Scenario: Two hundred people
- **WHEN** the office shows 200 people
- **THEN** the camera, tags and cards respond without noticeable delay, and no tokens are spent
