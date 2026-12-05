# office-view Specification

## Purpose

What you see and do in the office window: the isometric room and its areas, each agent's character, desk and
status, you as CEO, the Needs you tray, the Projects and Board tabs, how the office grows with the team, and
how the window stays live, private and usable without 3D.

## Requirements

### Requirement: Open the office privately
The office window SHALL show agent activity only after it has proved it has the office's secret key. A
command SHALL print a private link that carries the key. After the first visit the browser SHALL remember
the key, so the plain address works. The key SHALL never stay in the address bar after the page opens.

#### Scenario: First visit with the private link
- **WHEN** you open the private link the command printed
- **THEN** the office appears, and the address bar shows only the plain address

#### Scenario: Next visit with the plain address
- **WHEN** you open the plain address in the same browser later
- **THEN** the office appears without asking for anything

#### Scenario: No key
- **WHEN** someone opens the plain address in a browser that has never had the key
- **THEN** no agents or activity are shown, and the page explains how to get the private link

#### Scenario: Wrong key
- **WHEN** the remembered key no longer matches, for example after the office's key was replaced
- **THEN** the page forgets it, shows no activity, and explains how to get a new private link

### Requirement: An office with areas
The office SHALL be shown from an isometric angle on a green lot, with team areas on coloured rugs, a café,
a game corner, a sofa corner, plants and a lakeside park outside. Each area SHALL have a name label.

#### Scenario: Areas are named
- **WHEN** the office opens
- **THEN** you can read the names of the team areas, the café and the game corner in the room

### Requirement: Every agent has a face, a look and a desk
The office SHALL show one character and one desk for every agent on the roster. Each character SHALL have a
face and the look set in the roster (skin, hair, accessory, shirt colour), with sensible defaults when none is
set. Each desk SHALL show the personal items set in the roster, at most three.

#### Scenario: The whole team is there
- **WHEN** the roster has eight agents
- **THEN** the office shows eight desks, each with a character and a name tag

#### Scenario: Looks from the roster
- **WHEN** the roster gives the Reviewer glasses and a ponytail, and a lamp and books on the desk
- **THEN** the Reviewer's character wears glasses and a ponytail, and its desk shows a lamp and books

#### Scenario: No look set
- **WHEN** an agent has no look in the roster
- **THEN** it still gets a face and a look picked from its name, the same every time

### Requirement: The office grows with the team
New agents on the roster SHALL get a desk in the new-hires area. When that area is full, a new wing SHALL
open with more desks. An agent's desk SHALL never move once given, including after a reload.

#### Scenario: A new hire
- **WHEN** you add a ninth agent to the roster and restart the office
- **THEN** it appears at a desk in the new-hires area, and nobody else has moved

#### Scenario: A new wing
- **WHEN** the new-hires area is full and another agent is added
- **THEN** a new wing opens and the new agent sits there

### Requirement: You are in the office
The office SHALL show you, the CEO, in your own corner office with a name tag that reads "You · CEO".

#### Scenario: Finding yourself
- **WHEN** the office opens
- **THEN** your character stands in the corner office with the "You · CEO" name tag

### Requirement: Status you can read at a glance
Each character SHALL show its agent's status with a coloured dot and a pose: using a tool, thinking, waiting
for you, handing off, done, free, or off shift. Waiting for you SHALL be the most noticeable status, with a
raised hand, an orange ring and a bubble. While working, the name tag SHALL show the project.

#### Scenario: Using a tool
- **WHEN** the Builder starts using the "Bash" tool in project "website"
- **THEN** the Builder is typing, its bubble reads "Running a command", and its name tag shows "website"

#### Scenario: Waiting for you
- **WHEN** an agent asks for your approval
- **THEN** it raises a hand, an orange ring pulses around it, and its bubble reads "Needs your OK"

#### Scenario: Off shift
- **WHEN** the Inbox Manager's shift has ended
- **THEN** its chair is empty and its name tag says "back later"

### Requirement: Doing now in plain words
The office SHALL describe what each agent is doing in plain words: the agent's own status line when its
latest note has one, otherwise a phrase for the tool it is using (for example "Editing a file"), otherwise its
status. It SHALL never show prompts, commands, code or file contents.

#### Scenario: From the tool
- **WHEN** an agent uses the "Edit" tool and its note has no status line
- **THEN** the office says it is "Editing a file"

#### Scenario: From a status line
- **WHEN** an agent's note carries the status line "Reviewing the server change"
- **THEN** the office shows "Reviewing the server change"

### Requirement: Needs you
A Needs you tray SHALL always be visible and list every agent waiting for your OK, with its project and how
long it has waited, most urgent first. "Show me" SHALL select that agent in the room. The tray SHALL say where
to answer (Claude Code) and SHALL NOT approve or deny anything itself. The summary line SHALL show how many
asks wait.

#### Scenario: An ask appears
- **WHEN** the Reviewer asks for your approval in project "parks-and-recs"
- **THEN** the tray lists the Reviewer, "parks-and-recs" and how long it has waited, and the summary counts 1

#### Scenario: Nothing waiting
- **WHEN** no agent is waiting for you
- **THEN** the tray says "Nothing needs you right now" and looks calm

### Requirement: Summary line and team list
The top of the window SHALL show how many agents are working, need you and are free, and the local time. A
team list SHALL show every agent with its dot, status and doing-now words, most urgent first.

#### Scenario: Counting the team
- **WHEN** two agents are using tools, one is waiting for you and five are free
- **THEN** the summary reads "2 working · 1 needs you · 5 free"

#### Scenario: Most urgent first
- **WHEN** the Reviewer is waiting for you and the Builder is using a tool
- **THEN** the Reviewer is listed above the Builder

### Requirement: Projects tab
A Projects tab SHALL list every project the office has heard of, the agents working in each right now with
what they are doing, and how many asks wait there.

#### Scenario: Who is in a project
- **WHEN** the Builder works in "website" and the Reviewer waits for you in "parks-and-recs"
- **THEN** "website" lists the Builder, and "parks-and-recs" lists the Reviewer and "1 waiting for your OK"

### Requirement: Board tab
A Board tab SHALL list every agent with its status, doing-now words, project and how long it has had this
status, in the same order as the team list.

#### Scenario: Reading the board
- **WHEN** you open the Board tab
- **THEN** every agent on the roster has one row with status, doing now, project and time

### Requirement: Agent card
Clicking a character, a team-list row or a board row SHALL open a card with the agent's name, role, status,
doing-now words, project, how long, and its desk items. Escape or the close button SHALL close it.

#### Scenario: Looking at one agent
- **WHEN** you click the Builder while it edits a file in "website"
- **THEN** a card shows "Builder", "Editing a file", "website" and how long it has been doing so

### Requirement: Live without reloading
The window SHALL show each change within one second, without a reload. If the connection drops, the window
SHALL say the office is offline, keep trying, and show the current picture again once it is back.

#### Scenario: The office restarts
- **WHEN** the office is restarted, for example by an update
- **THEN** the window shows "The office is offline, reconnecting…", and when it is back the banner disappears
  and every agent shows its current status

### Requirement: Move the camera
You SHALL be able to turn and zoom the view with the mouse, touch or buttons, within limits that keep the
office in sight, and reset it with one button.

#### Scenario: Reset the view
- **WHEN** you have zoomed far in and press "Reset view"
- **THEN** the camera goes back to the starting view of the whole office

### Requirement: Usable without 3D and with less motion
If the browser cannot draw 3D, the summary, team list, Needs you tray, tabs and cards SHALL still work, with a
short note. When your system asks for reduced motion, characters SHALL change pose without moving animations.

#### Scenario: No 3D available
- **WHEN** the browser cannot draw 3D
- **THEN** the panels still work, with a note that the 3D room is unavailable

#### Scenario: Reduced motion
- **WHEN** your system is set to reduce motion
- **THEN** characters change pose without bobbing, typing or waving animations

### Requirement: The page only talks to your office
The office page SHALL load nothing from the internet and talk only to the office on your computer.

#### Scenario: Offline computer
- **WHEN** your computer has no internet connection
- **THEN** the office page still loads and works fully

### Requirement: Agents have names
Each agent MAY have a personal name in the roster. Where it has one, the office SHALL show the name wherever it
names the agent: the name tag, the Team list, Needs you, For you, the Board and Projects. The agent's role
SHALL show in smaller text in the Team list, on the agent card and on the Board, and SHALL NOT show on the name
tag. An agent without a name SHALL show its role instead, as before.

#### Scenario: Name first, role in small print
- **WHEN** the Builder is named "Leo" in the roster and you open the Team list
- **THEN** the row says "Leo", with "Builder" in smaller text after it

#### Scenario: The card says who and what
- **WHEN** you click Leo
- **THEN** the card's heading is "Leo", with "Builder · Writes the code" underneath

#### Scenario: No name yet
- **WHEN** an agent has no name in the roster
- **THEN** the office shows its role, such as "Reviewer", wherever it would show the name

#### Scenario: A bad name is refused
- **WHEN** a name in the roster is longer than 40 characters or has more than one line
- **THEN** the office does not start, and says which roster field to fix

### Requirement: The window says which release it is
The top of the office window SHALL show the release the office is running beside the office name, as
"Parks & Recs | v0.7.0", with the release in smaller grey text. The release SHALL be the one installed and
running on this computer. An office that is not running a release SHALL say "dev". Until the window has
reached the office, it SHALL show only "Parks & Recs".

#### Scenario: After an update
- **WHEN** the office is running release v0.7.0 and you open the office window
- **THEN** the top reads "Parks & Recs | v0.7.0"

#### Scenario: Running from a copy of the code
- **WHEN** the office is started from a copy of the code rather than an installed release
- **THEN** the top reads "Parks & Recs | dev"

#### Scenario: Not connected yet
- **WHEN** the window has not reached the office yet
- **THEN** the top reads "Parks & Recs", with no release
