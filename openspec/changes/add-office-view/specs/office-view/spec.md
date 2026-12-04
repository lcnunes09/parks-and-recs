# Spec Delta

## Purpose

What you see and do in the office window: the 3D room, each agent's character and status, the summary
line, the roster and agent card, and how the window stays live, private and usable without 3D.

## ADDED Requirements

### Requirement: Open the office privately
The office window SHALL show agent activity only after it has proved it has the office's secret key. A
command SHALL print a private link that carries the key. After the first visit the browser SHALL remember
the key, so the plain address works. The key SHALL never appear in the address bar after the page opens.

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

### Requirement: Every agent has a desk
The office SHALL show one desk and one character for every agent on the roster, each with a name tag that
shows the agent's name. Desks SHALL keep the same place every time the office opens.

#### Scenario: The whole team is there
- **WHEN** the roster has eight agents
- **THEN** the office shows eight desks, each with a character and a name tag

#### Scenario: Same seats each time
- **WHEN** you reload the office
- **THEN** every agent is at the same desk as before

### Requirement: Status you can read at a glance
Each character SHALL show its agent's current status with a coloured status dot and a pose: using a tool,
thinking, waiting for you, handing off, done, idle, or off shift. While using a tool, the tool's name SHALL
show above the character. Waiting for you SHALL be the most noticeable status.

#### Scenario: Using a tool
- **WHEN** the Builder starts using the "Bash" tool
- **THEN** the Builder is shown typing, with "Bash" above it and the "working" dot colour

#### Scenario: Waiting for you
- **WHEN** an agent asks for your approval
- **THEN** it raises a hand and its dot turns the "needs you" colour

#### Scenario: Off shift
- **WHEN** the Inbox Manager's shift has ended
- **THEN** its chair is empty with a "back later" sign

### Requirement: Summary line
The top of the window SHALL show how many agents are working (thinking, using a tool or handing off),
need you, and are idle, done or off shift, and SHALL update with every change.

#### Scenario: Counting the team
- **WHEN** two agents are using tools, one is waiting for you and five are idle
- **THEN** the summary reads "2 working · 1 needs you · 5 idle"

### Requirement: Roster panel
A panel SHALL list every agent with its name, status dot, status in words and, when working, its project.
Agents that need you SHALL be listed first, then working agents, then the rest, in the same order of
urgency the office uses everywhere.

#### Scenario: Most urgent first
- **WHEN** the Reviewer is waiting for you and the Builder is using a tool
- **THEN** the Reviewer is listed above the Builder

### Requirement: Agent card
Clicking a character or a roster row SHALL open a card with the agent's name, its status in words, its
project, the tool it is using if any, and how long it has had this status. Closing the card or pressing
Escape SHALL close it.

#### Scenario: Looking at one agent
- **WHEN** you click the Builder while it uses "Bash" in project "parks-and-recs"
- **THEN** a card shows "Builder", "Using a tool: Bash", "parks-and-recs" and how long it has been doing so

### Requirement: Live without reloading
The window SHALL show each change within one second of the office learning about it, without a reload. If
the connection drops, the window SHALL say the office is offline, keep trying to reconnect, and show the
current picture again once it is back.

#### Scenario: A change arrives
- **WHEN** an agent starts thinking
- **THEN** its character and the summary update within one second

#### Scenario: The office restarts
- **WHEN** the office is restarted, for example by an update
- **THEN** the window shows "The office is offline, reconnecting…", and when the office is back the banner
  disappears and every agent shows its current status

### Requirement: Move the camera
You SHALL be able to turn, tilt and zoom the view with the mouse or touch, within limits that keep the
office in sight, and reset it with one button.

#### Scenario: Reset the view
- **WHEN** you have zoomed far in and press "Reset view"
- **THEN** the camera goes back to the starting view of the whole office

### Requirement: Usable without 3D and with less motion
If the browser cannot draw 3D, the window SHALL still show the summary line, roster and agent cards, with a
short note. When your system asks for reduced motion, characters SHALL change pose without moving
animations.

#### Scenario: No 3D available
- **WHEN** the browser cannot draw 3D
- **THEN** the summary line and roster still work, with a note that the 3D room is unavailable

#### Scenario: Reduced motion
- **WHEN** your system is set to reduce motion
- **THEN** characters change pose without bobbing, typing or waving animations

### Requirement: The page only talks to your office
The office page SHALL load nothing from the internet and talk only to the office on your computer.

#### Scenario: Offline computer
- **WHEN** your computer has no internet connection
- **THEN** the office page still loads and works fully
