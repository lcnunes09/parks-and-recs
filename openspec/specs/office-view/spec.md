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

### Requirement: A published release finishes the row that asked for it
When a release is published, the office SHALL show the Ship step of the row that asked for it as done and SHALL
move that row to the Archive by itself, with the reason "Published" and the version (for example
"Published v0.17.0"). The row SHALL stop saying that it has an answer for the owner, SHALL leave the header count,
the lantern, the tab number and the N key, and SHALL NOT add a sound or an alert.

#### Scenario: The release goes out
- **WHEN** the owner presses Release on the card a release thread asked for and the release is published
- **THEN** that thread's row shows Ship done, moves to the Archive with "Published v0.17.0" and "Archived just now",
  and no longer shows "Has an answer for you"

#### Scenario: Quiet
- **WHEN** a row is finished by a published release
- **THEN** nothing is added to Needs you, the lantern stays as it was, no sound plays and the tab count does not
  change

#### Scenario: Links only
- **WHEN** the owner looks at the finished row in the Archive
- **THEN** it links to the published release and to its thread, and offers no Approve, Allow, Clear or Dismiss

#### Scenario: The Archive filter knows it
- **WHEN** the owner filters the Archive by reason
- **THEN** "Release published" is one of the choices, next to thread ended, no news for 4 hours, pull request merged
  and pull request closed

### Requirement: A row is tied to the release its thread asked for
The office SHALL finish a row only for the release that was asked for from that row's own thread, in that row's own
project, and for that version. A release of another project SHALL NOT finish the row, and neither SHALL a release of
a different version than the one the thread asked for.

#### Scenario: Asked through the relay
- **WHEN** a release card was opened because a thread asked for it, and that release is published
- **THEN** that thread's row, and only that row, is finished

#### Scenario: Another project
- **WHEN** a release is published for a different project than the row's
- **THEN** the row is not finished and does not change

#### Scenario: Several releases the same day
- **WHEN** two releases of the same project are published the same day, one asked for by each of two threads
- **THEN** each row finishes with its own version, and neither row finishes with the other's

#### Scenario: A replaced request
- **WHEN** a thread's request for a version is replaced by a newer request for another version and the newer one is
  published
- **THEN** the row finishes with the newer version, and the older version is never shown as published

#### Scenario: The card was opened some other way
- **WHEN** a card was opened on this computer, with no thread asking, and one release row in that project could be
  the one it belongs to
- **THEN** that row is finished by the publish

#### Scenario: Two rows could match
- **WHEN** a release is published without a known asker and two rows in that project could be the one it belongs to
- **THEN** neither row is finished, both stay as they were, and nothing is guessed

### Requirement: Only a published release finishes the row
A release that is not published SHALL NOT finish the row or move it to the Archive. The row SHALL keep showing its
real state in plain words.

#### Scenario: Stopped
- **WHEN** the release was stopped (a check failed, or GitHub refused it)
- **THEN** the Ship step stays open, the row stays at home and says the release was stopped with the card's reason,
  and nothing is archived

#### Scenario: Not now
- **WHEN** the owner puts the release aside with "Not now"
- **THEN** the row stays at home, says the release is on hold, and keeps the held note on Rosa's board

#### Scenario: Still waiting for the owner
- **WHEN** the card is open and Release has not been pressed
- **THEN** the row stays at home and says the release waits for the owner

#### Scenario: Only a draft
- **WHEN** the release was saved on GitHub as a draft and not published
- **THEN** the row stays at home and says it was saved as a draft, and it is not shown as "Published"

#### Scenario: Expired or dismissed
- **WHEN** the request expired, or the owner dismissed it, without a release
- **THEN** the row stays as it was, and nothing says the release went out

### Requirement: The install file does not hold the row open
A published release SHALL finish its row whether or not the install file is attached yet. The install status of the
release SHALL keep being shown on the Release card and in the Releases table, and SHALL NOT change the row.

#### Scenario: Still building
- **WHEN** a release is published and its install file is still being built
- **THEN** the row finishes and is archived as "Published v0.17.0", and the card and the Releases table say
  "Published, building the install file…"

#### Scenario: The install file does not appear
- **WHEN** the install status later says "The install file did not appear"
- **THEN** the row stays in the Archive, unchanged and quiet; the card and the table carry the message

#### Scenario: Ready
- **WHEN** the install file arrives
- **THEN** the card and the table say "Ready: run parks-update" and the row does not change

### Requirement: The record of what was published decides
The office SHALL decide that a release is published from its own record of what the release door published, and SHALL
NOT need a new reading of GitHub for it. The record SHALL be kept across a restart.

#### Scenario: The office restarts after a publish
- **WHEN** the office is restarted after a release was published
- **THEN** the row is still finished and archived as "Published v0.17.0", and the release is not published again

#### Scenario: No internet
- **WHEN** the office has no internet after a publish
- **THEN** the row is already finished from the record, and only the install status says "as of" its last good look

#### Scenario: The release was published elsewhere
- **WHEN** a release was published outside the office, for example by hand on GitHub
- **THEN** the office has no record of it, no row is finished, and nothing claims the release went out through the
  office

#### Scenario: The GitHub token is missing
- **WHEN** no GitHub read token is set but the release door published a release
- **THEN** the row still finishes, because the record is the office's own and needs no token

### Requirement: Finished work comes back when a new release is asked for
A row finished by a published release SHALL leave the Archive and show at home when its thread asks for another
release or starts new work. News from the thread within 15 minutes after the publish SHALL be counted as part of
finishing the release and SHALL NOT bring the row back.

#### Scenario: The thread says it is done
- **WHEN** the thread sends a closing note 2 minutes after the release was published
- **THEN** the row stays finished in the Archive

#### Scenario: A second release is asked for
- **WHEN** the same thread asks for another version after the first was published
- **THEN** the row leaves the Archive, shows the new request at home with Ship open, and the first version stays in
  the History of the release board

#### Scenario: Much later news
- **WHEN** the thread sends new work notes an hour after the publish
- **THEN** the row leaves the Archive and shows its real state at home, like any archived work that starts again

### Requirement: Free teammates are those with no thread
A teammate SHALL count as free when they hold no active thread. Every teammate, free or not, SHALL have a portrait.
Where the Threads panel lists free teammates, and the link that opens the teammates page, is set by the Threads
panel change (`name-the-ask-in-needs-you`).

#### Scenario: A free teammate
- **WHEN** a teammate has no thread
- **THEN** they count as free and show their portrait and role

#### Scenario: A teammate on a thread
- **WHEN** a teammate holds an active thread
- **THEN** they do not count as free

### Requirement: A Teammates view on the Board
The Board page SHALL offer a switch between Threads and Teammates, without a sixth tab. The Teammates view SHALL
list every teammate, free ones last, each with a portrait, their role, what they are on now with its project, their
model and their work tokens today. It SHALL NOT list earlier steps.

#### Scenario: A teammate on a thread
- **WHEN** the owner opens the Teammates view while Leo has a build thread
- **THEN** Leo's row shows the thread, its project, his model and his work tokens

### Requirement: The Teammates view counts and opens
Above the list the Teammates view SHALL count the teammates, the hired extras and the threads waiting in line.
Tapping a teammate SHALL open their card, as in the office. Hired extras SHALL be marked ("Builder, extra"), and
the thread with no role yet SHALL show held on Sam.

#### Scenario: The count line
- **WHEN** nine teammates are listed, one of them hired, and one thread is waiting in line
- **THEN** the view says nine teammates, one extra and one waiting in line

#### Scenario: Open a teammate
- **WHEN** the owner taps a teammate in the view
- **THEN** the teammate's card opens

#### Scenario: A hired extra
- **WHEN** an extra builder has been hired
- **THEN** the view lists them as "Builder, extra" until their thread ends

#### Scenario: The phone
- **WHEN** the owner uses the phone
- **THEN** the switch keeps the five tabs, and the Teammates view shows one card per teammate

### Requirement: A thread in line that is working says so
A thread in line (no teammate of its role is free and no extra seat is open) SHALL show its own state, followed by
"· no desk yet": "Working · no desk yet" when its latest note says it is working, "Has an answer for you · no desk
yet" when it replied, and the ordinary quiet line ("No news for N min") plus "· no desk yet" when it went quiet. A
thread that asks the owner something SHALL be shown as Needs you, like any asking thread, with no desk note.

#### Scenario: Working with no desk
- **WHEN** a Spec writer thread is working and every Spec writer seat is taken
- **THEN** its row reads "Working · no desk yet", not "Waiting"

#### Scenario: Replied with no desk
- **WHEN** a thread in line has replied and is quiet
- **THEN** its row reads "Has an answer for you · no desk yet", in the quiet style, apart from "Working"

#### Scenario: Asking
- **WHEN** a thread in line asks the owner a question
- **THEN** it is shown as Needs you with no desk note

### Requirement: "Waiting" is only for a thread that has done no work yet
A row SHALL read "Waiting N min for a <role> · first in line" (or "Nth in line") only for a thread that has started
but done no work yet. Minutes and place in line SHALL NOT be shown for a thread that is working.

#### Scenario: Not started
- **WHEN** a thread has started but has done no work yet and no desk is free
- **THEN** its row reads "Waiting 3 min for a Spec writer · first in line"

#### Scenario: It starts working
- **WHEN** that thread then does work with no desk free
- **THEN** the row changes to "Working · no desk yet" and the minutes and place in line disappear

### Requirement: Every row in line carries a status, bar, role and project
A row in line SHALL show a status line, the stage bar of its stage, its role, its project and, only where the office
knows them, the cloud mark and the model. A part the office does not know SHALL be left out, never guessed. No
teammate name, no expected desk and no waiting estimate SHALL be shown.

#### Scenario: Cloud thread on a known model
- **WHEN** a cloud UX designer thread on Sonnet 5.5 works with no desk
- **THEN** its row shows "Working · no desk yet", the stage bar, "UX designer", "In the cloud" and "Sonnet 5.5"

#### Scenario: Model unknown
- **WHEN** a thread in line has not reported its model
- **THEN** the row shows no model and does not guess one

### Requirement: A row with no teammate looks unseated
A row in line SHALL show a dashed portrait with a small desk and the role name where a seated row shows the
teammate's portrait and name, and one quiet note: "It takes a seat when one frees up. Its work is not paused." The
portrait SHALL have the text name "No teammate seated yet" for screen readers. The state SHALL always be in words,
never in outline or colour alone.

#### Scenario: Seated row for comparison
- **WHEN** a thread has a desk
- **THEN** its row shows the teammate's portrait, name and role, and no desk note

### Requirement: A desk freeing up changes the row quietly
When a desk frees up for a thread in line, its row SHALL swap to the teammate's portrait, name and role with no
sound, no Chat line, no movement and no flash. Who gets the desk and in what order SHALL stay as the seating
requirements say.

#### Scenario: Desk arrives
- **WHEN** a teammate's thread ends and the first thread in line takes the desk
- **THEN** that row now shows the teammate and loses the desk note, and Chat gets no new line

### Requirement: The office view labels threads without a desk
When one or more threads work without a desk, the office view SHALL show a small label in a lower corner of the
room, "N working, no desk yet". The label SHALL NOT be animated, no character SHALL be added to the room, and the
limit on extras SHALL NOT change. Clicking it SHALL open the Threads panel on that row.

#### Scenario: The label opens the panel
- **WHEN** the owner clicks "1 working, no desk yet"
- **THEN** the Threads panel opens on that thread's row

### Requirement: The label and header count the right threads
The label SHALL count only threads that are working or have replied, never threads that have done no work yet. The
Threads panel header SHALL count threads working and threads waiting separately.

#### Scenario: One thread without a desk
- **WHEN** five desks are taken and one more thread is working
- **THEN** the room shows "1 working, no desk yet" and still only five characters

#### Scenario: Nobody without a desk
- **WHEN** every working thread has a desk
- **THEN** no label is shown

#### Scenario: Header counts
- **WHEN** three threads work and one has not started working yet
- **THEN** the header says "3 working · 1 waiting"

### Requirement: A missing title or role is yellow, dashed and marked
A row carrying the warning from the missing-title requirement ("Needs fixing: no title", "Needs fixing: no role" or
"Needs fixing: no title and no role") SHALL have a yellow background, a dashed edge and a triangle mark in front of
the warning, in light and dark looks. The warning SHALL NOT be shown with orange, which means waiting on the owner.
The rest of the row (status, stage bar, project) SHALL stay as for any row.

#### Scenario: Role missing in line
- **WHEN** a thread in line has a title but no role
- **THEN** its row shows the title, "Working · no desk yet" and, where the role name would be, the triangle and
  "Needs fixing: no role", on a yellow dashed row

#### Scenario: Title and role missing
- **WHEN** a thread reports neither
- **THEN** the row shows "Needs fixing: no title and no role" and nothing else added for it

### Requirement: Each repository's reading stands on its own
The office SHALL track how reading goes for each repository separately. A repository that cannot be reached three
reads in a row SHALL be marked unreachable on its own, and the pull request chips, notes and ready entries of every
other repository SHALL stay. The whole reading SHALL be marked old only when every repository that is not refused is
unreachable. A repository the token cannot see SHALL be handled as before.

#### Scenario: One repository is down, another is fine
- **WHEN** one repository cannot be reached for three reads in a row and another is read fine
- **THEN** the reading stays connected, the fine repository keeps its chips, notes and ready entries, and the
  unreachable repository is marked as such on its own line

#### Scenario: A pull request of the unreachable repository
- **WHEN** a row points to an open pull request in the unreachable repository
- **THEN** it shows no status and says "Reading this pull request failed. The office will try again."

#### Scenario: It comes back
- **WHEN** the unreachable repository answers again
- **THEN** it is read fine again and its pull requests return to their chips and notes

#### Scenario: Every repository is down
- **WHEN** every repository that is not refused is unreachable
- **THEN** the whole reading is marked old, as before

### Requirement: The check command covers repositories heard from notes
`npm run office:github-repos -- status` SHALL check every repository the office reads, including those it heard of
from thread notes, and label them "from notes". It SHALL learn their names from the running office on this
computer, using names only. When the office is not running it SHALL say so and check the saved repositories only.

#### Scenario: A repository known only from notes
- **WHEN** a thread named a pull request in a repository that is neither the clone nor added
- **THEN** the status command checks it and prints its result like the others

#### Scenario: The office is not running
- **WHEN** the office cannot be reached
- **THEN** the command says repositories heard from notes are not listed and still checks the saved ones

### Requirement: A row between steps counts quiet time from its own news
A row between two steps (finished one step, nobody holds it, waiting for the next teammate) SHALL count its quiet
time from the last news of its own thread only, never from another thread of the same teammate.

#### Scenario: Another thread of the same teammate keeps talking
- **WHEN** a row is waiting for a Reviewer, its own thread was last heard 5 hours ago, and another thread of the
  teammate who finished it sent news 10 minutes ago
- **THEN** the row counts 5 hours of quiet

#### Scenario: A row with no news of its own
- **WHEN** a row between steps has never had news of its own thread
- **THEN** it counts quiet time from when it was first seen, and never from a teammate's news

### Requirement: A row between steps whose pull request cannot be read leaves after 4 hours
A row between steps that has a pull request the office cannot read ("Checks not read" because the token cannot see
the repository, cannot read checks, the reading failed, or the office is not reading GitHub on this computer) SHALL
move to the Archive after 4 hours with no news. A pull request that is merely not read yet SHALL NOT start this. A
row whose pull request is read and open SHALL stay until that pull request ends, whatever the quiet time.

#### Scenario: Unreadable pull request, closed thread
- **WHEN** a row is waiting for a Reviewer, its pull request shows "Checks not read" because the token cannot see
  the repository, and 4 hours pass with no news
- **THEN** the row moves to the Archive with the reason "No news for 4 hours"

#### Scenario: The office is not reading GitHub
- **WHEN** a row is waiting for a Reviewer, its pull request shows "Checks not read" because the office is not
  reading GitHub, and 4 hours pass with no news
- **THEN** the row moves to the Archive with the reason "No news for 4 hours"

#### Scenario: Not read yet
- **WHEN** a row's pull request shows "Checks not read" with the reason "not read yet" and 5 hours pass with no news
- **THEN** the row stays, and is judged again once the pull request is read

#### Scenario: A readable open pull request
- **WHEN** a row waiting for a Reviewer has an open pull request whose status is read, and 8 hours pass with no news
- **THEN** the row stays at home until that pull request merges or closes

#### Scenario: A draft pull request
- **WHEN** a row is waiting for a Reviewer, its only pull request is a draft, and 8 hours pass with no news
- **THEN** the row stays, because a draft is read and its author may still finish it

#### Scenario: The pull request ends first
- **WHEN** an unreadable pull request is later read and found merged
- **THEN** the row moves to the Archive as "Pull request merged", as for any ended pull request

### Requirement: An archived row between steps comes home when its next step starts
An archived row between steps SHALL come home when a thread of its next step starts or its own thread sends news,
as for any archived row.

#### Scenario: A Reviewer starts
- **WHEN** a row was archived after 4 quiet hours and a Reviewer thread for the same work then starts
- **THEN** the row is home again, held by that Reviewer

#### Scenario: Its own thread speaks again
- **WHEN** an archived row's own thread sends news
- **THEN** the row is home again

### Requirement: The line only shows threads that are really waiting
A row SHALL show "Waiting ... for a <role>" only while the thread is actually waiting for a seat: no teammate with
its role is free, and no extra seat is open. A row that has been seated, or a thread that has finished, SHALL NOT
show as waiting. The count on the "N waiting" badge and in the Control tower SHALL follow the same facts.

#### Scenario: Rows leave the line
- **WHEN** four threads finish and four threads were waiting for builders
- **THEN** within the next refresh none of the four rows says "Waiting", and the "waiting · extras full" badge
  clears

#### Scenario: The line closes up
- **WHEN** the first thread in line is seated and two threads still wait
- **THEN** the next row now says "first in line" and the last one "2nd in line", with the waiting time each had

#### Scenario: Nobody flickers
- **WHEN** a seat frees and a thread takes it
- **THEN** no row appears in the line for a moment, disappears and appears again

#### Scenario: A finished row stays home
- **WHEN** a thread's seat frees after its plain report
- **THEN** its row stays in the Threads panel with the same words, is not archived because of that, and shows no
  teammate desk

#### Scenario: Nobody visibly working
- **WHEN** a new thread needs a Builder and every Builder seat is held only by archived rows or by threads left on
  a prompt for 4 hours
- **THEN** the new thread is seated at once and no "Waiting for a Builder" row appears

#### Scenario: Archive rules are unchanged
- **WHEN** a row whose seat was freed is quiet for 4 hours, or its pull request merges
- **THEN** it goes to the Archive exactly as before (now also freeing its seat), and a row that comes home from the Archive takes a seat like
  any thread that speaks again
