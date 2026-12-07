## MODIFIED Requirements

### Requirement: Needs you
A Needs you tray SHALL list every agent waiting for your OK, with its project and how long it has waited, most
urgent first. "Show me" SHALL select that agent in the room. The tray SHALL say where to answer (Claude Code) and
SHALL NOT approve or deny anything itself. The summary line SHALL show how many asks wait. Needs you SHALL be the
only place that shows what waits for you right now.

#### Scenario: An ask appears
- **WHEN** the Reviewer asks for your approval in project "parks-and-recs"
- **THEN** the tray lists the Reviewer, "parks-and-recs" and how long it has waited, and the summary counts 1

#### Scenario: Nothing waiting
- **WHEN** no agent is waiting for you
- **THEN** the tray says "Nothing needs you right now" and looks calm

### Requirement: Summary line and team list
The top of the window SHALL show how many agents are working, need you and are free, and the local time. A
team list SHALL show every agent with its dot, status and doing-now words, most urgent first.

In the left column, an open Team and an open Chat SHALL share the space below Needs you evenly, each scrolling on
its own with its header in view. A folded section SHALL take only its header's height, and the other open section
SHALL take the room it frees.

#### Scenario: Counting the team
- **WHEN** two agents are using tools, one is waiting for you and five are free
- **THEN** the summary reads "2 working · 1 needs you · 5 free"

#### Scenario: Most urgent first
- **WHEN** the Reviewer is waiting for you and the Builder is using a tool
- **THEN** the Reviewer is listed above the Builder

#### Scenario: Team and Chat share
- **WHEN** Team and Chat are both open and both are long
- **THEN** each gets about half of the space under Needs you and scrolls inside it

#### Scenario: Chat folded
- **WHEN** you fold Chat
- **THEN** Team grows into the space Chat used

### Requirement: Projects tab
A Projects tab SHALL list every project the office has heard of in the last 30 days, projects with someone in them
first, then the most recent work first. Each project SHALL show the agents working in it right now with what they
are doing and how many asks wait there, or, when nobody is in it, when work last happened there ("Last work 2 h
ago"). A project the office has not heard of for more than 30 days SHALL leave the list.

#### Scenario: Who is in a project
- **WHEN** the Builder works in "website" and the Reviewer waits for you in "parks-and-recs"
- **THEN** "website" lists the Builder, and "parks-and-recs" lists the Reviewer and "1 waiting for your OK"

#### Scenario: A project nobody is in right now
- **WHEN** the last note from "parks-and-recs" arrived two hours ago and nobody works there now
- **THEN** Projects still lists "parks-and-recs" with "Last work 2 h ago"

#### Scenario: An old project
- **WHEN** the office last heard from "budget-app" 31 days ago
- **THEN** Projects does not list "budget-app"

#### Scenario: Work that is not code
- **WHEN** Otto works on your email and the team names his area "Email"
- **THEN** Projects has an "Email" card showing Otto and what he is doing, the same as any repository

## ADDED Requirements

### Requirement: Needs you stays in sight
In the office view, Needs you SHALL sit at the top of the left column and SHALL never be squeezed by Team or Chat:
one calm line when nothing waits, and the waiting asks when there are some, using up to about half the column and
scrolling inside beyond that.

#### Scenario: A long team and a busy chat
- **WHEN** the team has twelve agents, the chat has a hundred lines and one ask waits
- **THEN** the ask is fully visible at the top of the left column without scrolling the column

### Requirement: Needs you in one place
On Projects, Board, Tokens and Control tower the left column SHALL step aside. While anything waits, a "Needs you"
button with the count SHALL sit with the tabs and take you back to the office with Needs you unfolded.

#### Scenario: On another page
- **WHEN** two asks wait and you open the Board
- **THEN** the left column is hidden, a "Needs you 2" button sits with the tabs, and choosing it opens the office
  with Needs you unfolded

#### Scenario: Nothing waiting on another page
- **WHEN** nothing waits and you open Projects
- **THEN** no Needs you card or button shows on that page

### Requirement: Quiet work says so
When an agent shows as working (thinking, using a tool or handing off) but the office has had no news from it for
3 minutes or more, the team list SHALL add "no news for N min" to its doing-now words and draw its dot hollow, and
its card SHALL show "Last news N min ago". An agent waiting for your OK SHALL NOT be marked quiet, because waiting
is what it is doing.

#### Scenario: Sam goes quiet
- **WHEN** Sam started running a command 12 minutes ago and the office has heard nothing since
- **THEN** Sam's row reads "Running a command · no news for 12 min" with a hollow dot, and Sam's card says "Last
  news 12 min ago"

#### Scenario: Busy and talking
- **WHEN** Sam has been running a command for 12 minutes and his last note arrived 30 seconds ago
- **THEN** Sam's row shows no "no news" words and a filled dot

#### Scenario: Waiting is not quiet
- **WHEN** the Reviewer has waited for your OK for 20 minutes
- **THEN** the Reviewer's row is not marked quiet

### Requirement: Rename a project
Each project card SHALL let you give the project a name of your own, and let you clear it to go back to the
office's name. The name SHALL be kept by the office and show everywhere the project's name shows (cards, Needs
you, Team, Board, Chat, the agent card) in every window and on every computer that shares the office. You SHALL be
able to rename "Other work" the same way. A name you gave SHALL win over the office's, and SHALL NOT change what
the agents report.

#### Scenario: Naming what the office can't tell
- **WHEN** work shows under "Other work" and you rename it "Taxes"
- **THEN** Projects, Needs you, Team and Chat say "Taxes" for it, in every open window

#### Scenario: Going back
- **WHEN** you clear the name you gave "Taxes"
- **THEN** it shows as "Other work" again

#### Scenario: Two projects, one name
- **WHEN** you try to give a project the name of another project
- **THEN** the office says that name is taken and keeps the old one
