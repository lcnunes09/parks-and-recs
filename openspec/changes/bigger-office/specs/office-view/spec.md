# Spec Delta

## MODIFIED Requirements

### Requirement: The office grows with the team
The home office SHALL never move or change size. Hired teammates SHALL sit in a hires wing beside it, on the side away from the lake and the road, in rows of
four desks, up to 12. The wing SHALL be built when the first teammate is hired and stay once built. A hired
teammate's desk SHALL never move for as long as they are hired, including after a reload. Every other agent added
to the roster after the home team SHALL get a desk in the same wing.

#### Scenario: A new hire
- **WHEN** the first teammate is hired and the office has no hires wing
- **THEN** the hires wing is built beside the home office with one row of four desks, the new teammate sits in it,
  and nobody in the home office has moved

#### Scenario: A new wing
- **WHEN** the hires wing's row is full and another teammate is hired
- **THEN** a second row of four desks appears in the same wing and the new teammate sits there

#### Scenario: A hire is let go
- **WHEN** a hired teammate is let go
- **THEN** their desk is free and the wing's walls stay, and nobody else's desk moves

#### Scenario: Twelve hires
- **WHEN** 12 teammates are hired
- **THEN** the wing shows 12 of 12 desks taken and the Hire button stays unavailable with its reason

## ADDED Requirements

### Requirement: An extras area with a pod for each role
Extras SHALL sit in an extras area beyond the hires wing, on the same side. The area SHALL hold one pod of four desks for each role
that has had an extra, drawn in the colour of that role. A role's pod SHALL be built when its first extra needs it
and shrink desk by desk as extras leave. The pod's walls SHALL stay once built.

#### Scenario: The first Builder extra
- **WHEN** a Builder extra is seated and every hot desk in the Build room is taken
- **THEN** a Builder pod is built in the extras area and the extra sits in it

#### Scenario: A pod shrinks
- **WHEN** the last extra of a pod leaves
- **THEN** its desks go away one by one and the empty pod's walls stay

#### Scenario: A quiet office
- **WHEN** no extra has ever needed a pod
- **THEN** the extras area is not drawn

### Requirement: Standing desks
Six standing desks SHALL stand along a wall of the home office, each marked with a small stool. They SHALL be used
only when a person has no other desk, and SHALL be counted as seats.

#### Scenario: Every desk is taken
- **WHEN** a new extra arrives and every hot desk and pod desk is taken
- **THEN** the extra sits at a standing desk and keeps their card and their speech

#### Scenario: Standing desks are free again
- **WHEN** the extra at a standing desk leaves
- **THEN** the standing desk is free

### Requirement: Names that stay readable
Each person's name tag SHALL be shown at one of three levels, chosen by how many tags are on screen and never set
by hand: full (up to 8 tags), name only (9 to 16) or ring (17 or more). The level SHALL follow how big people look
on screen, so zooming in brings fuller tags back.

#### Scenario: A small crowd
- **WHEN** seven people are on screen
- **THEN** every tag is full

#### Scenario: Zooming in
- **WHEN** the owner zooms in until only eight people are on screen
- **THEN** the tags are full again

#### Scenario: The level does not flicker
- **WHEN** the count of people on screen moves back and forth across a boundary within a couple of seconds
- **THEN** the level changes once the new count has held, not on every step

### Requirement: What each tag level shows
At the full level a tag SHALL show what the office shows today, minus repeated words. At the name-only level a tag
SHALL show only a colour dot, the name and a cloud sign when the thread runs in the cloud. At the ring level each
person SHALL be a ring in their role's colour with no text, and a chip SHALL count each role in each place when two
or more share it. At every level a person's name SHALL show on hover, tap or when they are picked.

#### Scenario: A busy day
- **WHEN** fourteen people are on screen
- **THEN** every tag shows only a dot and a name, and a cloud sign where it applies

#### Scenario: A crowd
- **WHEN** twenty people are on screen
- **THEN** people are rings in their role's colour, a chip such as "Builders 4" counts the Builders in each place (the home office, the hires wing, one pod, the standing desks), and a person's name
  shows when the owner hovers or taps them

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
The camera SHALL open on the home office, as today. A **Fit all** button, also on the key F, SHALL bring the whole
built office into view. When a wing or pod is built for the first time, the camera SHALL glide once to show it.
Zoom SHALL keep a limit in and out so the office never shrinks to a dot. Once any wing exists, a small map SHALL
appear in a corner, and choosing a room on it SHALL move the camera there. Reset view SHALL still return to the
starting view.

#### Scenario: Fit all
- **WHEN** the owner presses F with a wing built
- **THEN** the camera shows the home office and the wing together

#### Scenario: The wing opens
- **WHEN** the first hire opens the hires wing
- **THEN** the camera glides once to show it, and does not glide again for the second hire

#### Scenario: The map
- **WHEN** a wing exists and the owner picks the hires wing on the map
- **THEN** the camera moves there

#### Scenario: No wing yet
- **WHEN** no wing has been built
- **THEN** no map is shown

#### Scenario: Typing in a text box
- **WHEN** the owner presses F while typing in a text box
- **THEN** the key types a letter and the camera does not move

#### Scenario: Reduced motion
- **WHEN** the system is set to reduce motion and a wing opens
- **THEN** the camera moves to it without gliding

### Requirement: Find your way on a phone
On a phone the office SHALL show a tap row with Home, Hires, Extras and Park, each moving the camera to that part.
A Fit all chip SHALL return to the overview. Names SHALL show at the name-only level by default. Pinch zoom SHALL
keep the same limits. Everything that needs the owner SHALL stay in the Threads panel.

#### Scenario: Go to the hires wing
- **WHEN** the owner taps Hires
- **THEN** the camera shows the hires wing

#### Scenario: Wing not built
- **WHEN** no hire exists and the owner looks at the tap row
- **THEN** Hires and Extras are not offered

### Requirement: The office says when it is nearly full
When 90% of the seats are taken, the Control tower SHALL show one calm line such as "Office 45 of 50 seats". The line
SHALL be information only: not orange, with no sound, no badge and no count in the tab. It SHALL disappear when seats
free up. Seats SHALL count every desk the office can have under its current limits, including standing desks.

#### Scenario: Nearly full
- **WHEN** 45 of 50 seats are taken
- **THEN** the Control tower shows "Office 45 of 50 seats", in calm grey

#### Scenario: Plenty of room
- **WHEN** fewer than 90% of the seats are taken
- **THEN** the Control tower shows no seat line

### Requirement: Nobody is dropped or hidden when the office is full
When every desk and standing desk is taken, threads SHALL wait in line as the temporary teammates change defines. A
count chip such as "+3 waiting" SHALL stay at the top of the office. The Threads panel SHALL always list
everyone, whatever the 3D office shows.

#### Scenario: All seats taken
- **WHEN** every seat, including the standing desks, is taken and another thread needs an extra
- **THEN** the thread waits in line, the chip counts it, and the Threads panel lists it

### Requirement: A full office still works
With about 50 people, a built wing and every pod, the office SHALL stay usable on an ordinary computer and on a
phone, and SHALL spend no language-model tokens.

#### Scenario: Fifty people
- **WHEN** the office shows 50 people
- **THEN** the camera, tags and cards respond without noticeable delay, and no tokens are spent
