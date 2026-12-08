# Spec Delta

## ADDED Requirements

### Requirement: One Threads panel
The left column SHALL show one Threads panel in place of the separate Needs you and Team lists. Each row SHALL
be one active thread and show its title, who holds it (portrait, role and model), what it is doing now, and the
places to open it at the top right. A thread SHALL show by its own title when the office has it, otherwise as
"Untitled thread" with its project and where it runs. A closed thread SHALL leave the panel.

#### Scenario: A named thread
- **WHEN** a session named "Export button on Safari" is working in project lakeshore-app
- **THEN** the panel lists "Export button on Safari" under lakeshore-app with its holder and "Working"

#### Scenario: A thread without a name
- **WHEN** a session that was never named works in the desktop app
- **THEN** its row reads "Untitled thread" and says it runs in the desktop app, with no invented title

#### Scenario: A thread ends
- **WHEN** a thread's session ends
- **THEN** its row leaves the panel

### Requirement: A waiting thread says only what the office knows
A thread that waits for you SHALL say one of three things: "Allow this action" with the tool's name for a
permission request, "Asked you a question" after an asking step ends the turn, and "Needs you" for anything
else. Where answering from the office is available, a permission request SHALL also offer Allow and Not now. A
row SHALL NOT describe what a question says, say a pull request is ready, or carry an Approve button.

#### Scenario: A permission request
- **WHEN** a session on this computer stops to ask permission to run a command and answering from the office is on
- **THEN** its row reads "Allow this action" with the tool's name and shows Allow and Not now

#### Scenario: A permission request without answering from the office
- **WHEN** a session stops for permission and answering from the office is not available
- **THEN** its row reads "Allow this action" with the tool's name and says where the session runs, with no buttons

#### Scenario: A question
- **WHEN** a thread asked you a question and ended its turn
- **THEN** its row reads "Asked you a question" and shows no summary of the question

#### Scenario: Waiting without a reason
- **WHEN** Claude Code asks for you and gives no reason
- **THEN** the row reads "Needs you"

#### Scenario: No claim about a pull request
- **WHEN** a thread has a pull request and waits for you
- **THEN** the row shows the pull request badge and reads one of the three wordings above, never "ready" or "merge"

### Requirement: Places to act sit at the top right of the row
A row SHALL show a pull request badge that opens the pull request when the office knows it, and one "Thread"
link that opens the thread when the office has its address. Where it has no address (a terminal, desktop app or
editor session) the row SHALL show no Thread link and say where the session runs. Tapping the row itself SHALL
only unfold the steps of the piece of work: for each, the role, the teammate and the model.

#### Scenario: A cloud thread
- **WHEN** a cloud thread that opened pull request 251 is listed
- **THEN** its row shows a badge for pull request 251 and a Thread link that opens the thread

#### Scenario: A terminal session
- **WHEN** a terminal session needs you
- **THEN** its row shows no Thread link and says it runs in your terminal

#### Scenario: Unfolding a row
- **WHEN** you tap the body of a row
- **THEN** it lists each step with its role, teammate and model, and nothing is opened

### Requirement: Progress of a piece of work
When the office knows the stage of a piece of work, its row SHALL show six steps (Design, Spec, Build, Review,
QA, Ship), with finished steps ticked, the current step marked, and the current step in the waiting colour when
it waits for you. When the stage is not known the row SHALL show no steps.

#### Scenario: A stage waits on you
- **WHEN** a piece of work is in Review and waits for you
- **THEN** Design, Spec and Build are ticked, Review is marked in the waiting colour and QA and Ship are not started

#### Scenario: Stage not known
- **WHEN** the office does not know the stage of a thread
- **THEN** the row shows no steps

### Requirement: Order of projects and threads
The panel SHALL list each project once, the project with the most threads waiting on you first. Inside a
project it SHALL list threads that need you first (permission requests, then questions, then the rest, longest
waiting first), then working threads, then quiet threads, then threads waiting for a teammate. Free teammates
SHALL be listed once at the bottom. There SHALL be no separate summary count line; each project header SHALL
count its own waiting and working threads.

#### Scenario: Permission before question
- **WHEN** one thread has waited 5 minutes on a question and another stopped for permission 1 minute ago in the same project
- **THEN** the permission request is listed first

#### Scenario: Project with the most waiting
- **WHEN** lakeshore-app has 1 thread waiting on you and parks-and-recs has 2
- **THEN** parks-and-recs is listed first

#### Scenario: Needs you before working
- **WHEN** a project has a working thread and a waiting thread
- **THEN** the waiting thread is listed above the working one

### Requirement: Fold and filter projects
Each project header SHALL fold and unfold its threads. An "All projects" button SHALL open a checklist to show
one project or several, and "Show all" SHALL restore every project. A project hidden by the filter SHALL never
hide what needs you: the button SHALL say how many asks wait in hidden projects, and the lantern, the jump key
and the tab count SHALL still count every project.

#### Scenario: Show one project
- **WHEN** you tick only parks-and-recs in the checklist
- **THEN** only that project is listed and the button names it

#### Scenario: A hidden ask is still counted
- **WHEN** only parks-and-recs is shown and lakeshore-app has a thread waiting on you
- **THEN** the button says 1 ask waits in a hidden project and the tab count still includes it

#### Scenario: Fold a project
- **WHEN** you fold parks-and-recs
- **THEN** only its header and counts remain, and unfolding brings the threads back

### Requirement: The panel makes room for what needs you
The panel SHALL grow to fit every thread that waits on you with no cap. Chat SHALL shrink to a short strip of at
least two lines and the rest of the column SHALL scroll. On a phone, threads that need you SHALL stay open and
the other threads SHALL fold under one summary line.

#### Scenario: Many waiting
- **WHEN** six threads wait on you
- **THEN** all six rows are fully shown and chat keeps at least two lines

#### Scenario: Phone
- **WHEN** you open the office on a phone with one thread waiting and three working
- **THEN** the waiting thread is open and the three working threads fold under one summary line
