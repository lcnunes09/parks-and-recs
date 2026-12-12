# Spec Delta

## ADDED Requirements

### Requirement: One Threads panel
The left column SHALL show one Threads panel in place of the separate Needs you and Team lists. Each row SHALL
be one active thread with its title, who holds it (portrait, role and model), what it is doing now, and its
links at the top right (the pull request badge and the Thread link, as the show-me change defines them). A
thread without a title SHALL read "Untitled thread" with its project and where it runs. A closed thread SHALL
leave the panel.

#### Scenario: A named thread
- **WHEN** a session named "Export button on Safari" is working in project lakeshore-app
- **THEN** the panel lists "Export button on Safari" under lakeshore-app with its holder and "Working"

#### Scenario: A thread without a name
- **WHEN** a session that was never named works in the desktop app
- **THEN** its row reads "Untitled thread" and says it runs in the desktop app, with no invented title

#### Scenario: A thread ends
- **WHEN** a thread's session ends
- **THEN** its row leaves the panel

### Requirement: Team details and free teammates
The panel SHALL have a "Team details" link at the top that opens the Teammates page, and SHALL list the free
teammates once at the bottom, each with a portrait. The Teammates page and who holds each thread belong to the
role-seating change.

#### Scenario: Free teammates and the Teammates page
- **WHEN** Otto has no thread
- **THEN** Otto is listed once at the bottom with a portrait, and "Team details" at the top opens the Teammates page

#### Scenario: Tapping a row
- **WHEN** you tap the body of a row
- **THEN** it unfolds the steps of the piece of work and nothing is opened

### Requirement: A waiting thread says only what the office knows
A thread that waits on you for an answer SHALL say one of three things: "Allow this action" with the tool's
name for a permission request, "Asked you a question" after an asking step ends the turn, and "Needs you" for
anything else. Where the office can act on the answer, a permission request SHALL also offer Allow and Not now.
A row SHALL NOT describe what a question says or say a pull request is ready. A row SHALL carry an Approve
button only as the next requirement says.

#### Scenario: Seating rows are not these wordings
- **WHEN** a thread has no role yet or waits for a teammate
- **THEN** its row uses the role-seating change's wording, not these three

#### Scenario: A permission request the office can act on
- **WHEN** a session on this computer stops to ask permission to run a command and answering from the office is on
- **THEN** its row reads "Allow this action" with the tool's name and shows Allow and Not now

#### Scenario: A permission request it cannot act on
- **WHEN** a session stops for permission and the office cannot act on the answer
- **THEN** its row reads "Allow this action" with the tool's name and says where the session runs, with no buttons

#### Scenario: A question
- **WHEN** a thread asked you a question and ended its turn
- **THEN** its row reads "Asked you a question" as plain text in the waiting colour, with no box, and shows no summary of the question

#### Scenario: Waiting without a reason
- **WHEN** Claude Code asks for you and gives no reason
- **THEN** the row reads "Needs you"

#### Scenario: No claim about a pull request
- **WHEN** a thread has a pull request and waits on you
- **THEN** the row reads one of the three wordings, never "ready" or "merge", and has no Approve button, because the pull request badge is its link

### Requirement: Approving a step that has no pull request
An Approve button SHALL show only on a step with no pull request, and only where the office can act; with a pull
request there SHALL be only the link, and where the office cannot act, only the Thread link. A step waiting on
your approval SHALL name itself, as in "Design step · waiting for your approval". Only your press approves a step.

#### Scenario: A prototype step waits for you
- **WHEN** a design step with no pull request is finished and waits for your approval, and the office can record it
- **THEN** its row reads "Design step · waiting for your approval" in the waiting colour and shows Approve, and pressing it approves that step and nothing else

#### Scenario: An earlier step still waits
- **WHEN** a later step has started but an earlier finished step has not been approved
- **THEN** the row names the earlier step ("Spec step · waiting for your approval"), so it is clear which step waits

#### Scenario: The office cannot act
- **WHEN** a step with no pull request waits for your approval and the office cannot record it
- **THEN** its row shows the Thread link and no Approve button

#### Scenario: A step with a pull request
- **WHEN** a build step has pull request 251 and waits for your review
- **THEN** its row shows the badge for 251 and no Approve button

#### Scenario: Nothing is approved by itself
- **WHEN** a step with no pull request waits and you do nothing
- **THEN** the step stays waiting, however long it takes

### Requirement: Progress of a piece of work
When the office knows the steps of a piece of work, its row SHALL show only the steps that piece of work has,
each with its name under it: finished steps ticked, the current step marked, and the current step in the waiting
colour when it waits on you. A legend under the panel header SHALL say what the marks mean: done, now, waiting on
you, not started. When the steps are not known the row SHALL show none.

#### Scenario: A full chain waits on you
- **WHEN** a piece of work with Design, Spec, Build, Review, QA and Ship is in Review and waits on you
- **THEN** Design, Spec and Build are ticked, Review is marked in the waiting colour and the other steps are not started

#### Scenario: A short chain
- **WHEN** a quick fix has only Build, Review and Ship
- **THEN** its row shows only those three steps

#### Scenario: Steps not known
- **WHEN** the office does not know the steps of a thread
- **THEN** the row shows no steps

#### Scenario: The legend
- **WHEN** the panel is shown
- **THEN** a legend under its header names done, now, waiting on you and not started

### Requirement: Order of projects and threads
The panel SHALL list each project once, the project with the most threads waiting on you first. Inside a
project it SHALL list threads that wait on you first, then working threads, then quiet threads, then threads
waiting for a teammate. There SHALL be no separate summary count line; each project header SHALL count its own
waiting and working threads.

#### Scenario: Project with the most waiting
- **WHEN** lakeshore-app has 1 thread waiting on you and parks-and-recs has 2
- **THEN** parks-and-recs is listed first

#### Scenario: Waiting before working
- **WHEN** a project has a working thread and a thread waiting on you
- **THEN** the thread waiting on you is listed above the working one

### Requirement: Fold and filter projects
Each project header SHALL fold and unfold its threads. An "All projects" button SHALL open a checklist to show
one project or several, and "Show all" SHALL restore every project. A project hidden by the filter SHALL never
hide what waits on you from the lantern, the jump key and the tab count, which SHALL count every project.

#### Scenario: Show one project
- **WHEN** you tick only parks-and-recs in the checklist
- **THEN** only that project is listed and the button names it

#### Scenario: A hidden ask is still counted
- **WHEN** only parks-and-recs is shown and lakeshore-app has a thread waiting on you
- **THEN** the tab count and the lantern still include it

#### Scenario: Fold a project
- **WHEN** you fold parks-and-recs
- **THEN** only its header and counts remain, and unfolding brings the threads back

### Requirement: The panel makes room for what needs you
The panel SHALL grow to fit every thread that waits on you with no cap. Chat SHALL shrink to a short strip of at
least two lines and the rest of the column SHALL scroll. On a phone, threads that wait on you SHALL stay open
and the other threads SHALL fold under one summary line.

#### Scenario: Many waiting
- **WHEN** six threads wait on you
- **THEN** all six rows are fully shown and chat keeps at least two lines

#### Scenario: Phone
- **WHEN** you open the office on a phone with one thread waiting and three working
- **THEN** the waiting thread is open and the three working threads fold under one summary line
