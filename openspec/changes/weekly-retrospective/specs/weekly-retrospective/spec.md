## ADDED Requirements

### Requirement: The team looks back once a week
Each Sunday at 17:00 local time, or when the office next starts during that week if it was off, the office SHALL
hold a retrospective for the Monday-to-Sunday week ending that day. It SHALL hold at most one for any week, and it
SHALL happen before that week's Agent of the Week is chosen.

#### Scenario: Sunday evening
- **WHEN** it is Sunday 17:00 and the office is running
- **THEN** the team holds the week's retrospective and the notes appear in the chat

#### Scenario: The office was off
- **WHEN** the office starts on Sunday at 21:00 and no retrospective was held for that week
- **THEN** it holds the retrospective then

#### Scenario: Restarting
- **WHEN** the office restarts after the week's retrospective was held
- **THEN** it does not hold it again

#### Scenario: Missed the whole weekend
- **WHEN** the office starts on Tuesday and last week had no retrospective
- **THEN** it shows the plain summary of last week, without a model call, and marks it "late"

### Requirement: The numbers come first and cost nothing
For every retrospective, the office SHALL show a plain summary of the week from what it saw: for each teammate
who worked, their working time, working turns, work tokens, the projects and features they were on, features
moved a stage, questions asked of you, time spent waiting for your answer or approval, and gate stops. The
summary SHALL be made without any model call, and SHALL say that the office cannot see the quality of the work.

#### Scenario: A normal week
- **WHEN** Leo worked on two features in one project and Iris on one
- **THEN** the summary shows both teammates' numbers, their projects and features, and the line "Written from the week's activity, not from reading the work"

#### Scenario: A quiet teammate
- **WHEN** Rosa did no working turns last week
- **THEN** she is not in the summary and nothing is written or charged for her

#### Scenario: Work that is not code
- **WHEN** Otto worked all week in a project called Inbox with no repository
- **THEN** the summary treats it like any other project

### Requirement: Three short notes in each teammate's voice
When there is room in the budget, each teammate who worked SHALL have three notes: what went well, what could
improve, and one idea for how they work. Each note SHALL be one or two sentences, SHALL refer only to facts in the
week's summary, and SHALL be marked as written with fun tokens. A note SHALL NOT claim anything about the quality or
content of the work.

#### Scenario: Notes written
- **WHEN** the call succeeds for Leo and Priya
- **THEN** each has three notes in the chat and on their card, grounded in their numbers

#### Scenario: A note claims too much
- **WHEN** a returned note says a feature "had no bugs" or names something the summary does not contain
- **THEN** that note is dropped and the teammate shows the plain summary for that part

#### Scenario: Ideas without a pattern
- **WHEN** a teammate's numbers show nothing notable
- **THEN** their idea says so briefly, and no suggestion is made

### Requirement: Cost is small, fixed and visible
The notes for the whole team SHALL be written with one model call that uses at most about 3,000 tokens, paid
only from the shared growth pool. The office SHALL NOT use any teammate's own fun wallet, the Agent of the Week
bonus, or tokens of another day for it, and SHALL NOT retry a failed call. It SHALL run before that day's "Today's
thought" lines. The week's cost SHALL show in the Retrospective section.

#### Scenario: Pool has room
- **WHEN** Sunday's growth pool has 4,200 tokens left
- **THEN** the team's notes are written within the ceiling and the cost is shown

#### Scenario: Pool has too little room
- **WHEN** the growth pool has 800 tokens left
- **THEN** no model call is made, the plain summary is shown with "Notes skipped: no room in today's growth pool", and nothing is charged

#### Scenario: The call fails
- **WHEN** the call times out
- **THEN** the plain summary is shown, nothing is charged and no second call is made

#### Scenario: Thoughts skip, not the retrospective
- **WHEN** the retrospective used most of the pool
- **THEN** Sunday's "Today's thought" lines may skip for lack of room, and the retrospective is not affected

### Requirement: Teammates may suggest changes to their own instructions
A teammate MAY suggest at most one change per week to the instructions they start with, and only when their numbers
show a pattern the suggestion names as its reason. A suggestion SHALL change wording only. The office SHALL show it
in Needs you as a before-and-after with the reason, and SHALL NOT change anything until the owner approves.

#### Scenario: A suggestion appears
- **WHEN** Leo's features waited on approval for more than a day in two weeks running
- **THEN** Needs you shows Leo's suggestion with the old wording, the new wording and "Why: features waited on your approval two weeks running"

#### Scenario: Ignored
- **WHEN** the owner does not answer a suggestion
- **THEN** nothing changes, it stays in Needs you, and it ends after two weeks with a note in the chat

#### Scenario: Approved
- **WHEN** the owner approves a suggestion
- **THEN** the office records the decision, shows the exact new wording ready to adopt through the normal change process, and does not edit the teammate's instructions itself

#### Scenario: Declined
- **WHEN** the owner declines a suggestion
- **THEN** that suggestion is not made again for four weeks

#### Scenario: Too many
- **WHEN** a teammate's notes contain two suggestions
- **THEN** only the first is shown

### Requirement: Suggestions can never widen a teammate
A suggestion SHALL NOT change a teammate's model, permissions, tools, gates, sign-off rules, budgets, the projects
they work in, or anything outside their own instructions. A suggestion that would SHALL be dropped, and the office
SHALL say in the chat that it was dropped and why, without showing it as something to approve.

#### Scenario: A suggestion asks for more power
- **WHEN** a suggestion says to skip the approval step or use a bigger model
- **THEN** it is dropped, nothing appears in Needs you, and the chat says a suggestion was dropped because it would change what the teammate may do

#### Scenario: A model change is wanted
- **WHEN** the numbers suggest a teammate might need a bigger model
- **THEN** the retrospective does not propose it, and the existing model approval process remains the only way

### Requirement: What is shared with the model
The office SHALL send the model only teammate names, project and feature names, the week's counts and, for a
suggestion, the teammate's own instruction text. It SHALL NOT send messages, code, file contents, thread titles,
the project's instructions file, per-project add-ons or secrets.

#### Scenario: Checking what is sent
- **WHEN** the retrospective's model call is made
- **THEN** its content contains only names, counts and the teammate's own instruction text

### Requirement: The same team, in every project
The retrospective SHALL describe the team, not a repository. It SHALL work the same for any project, whether or
not it has a repository, and SHALL NOT be tied to a particular project's tools.

#### Scenario: Several projects in a week
- **WHEN** Leo worked in two projects
- **THEN** the retrospective gives one set of notes for Leo covering both

### Requirement: Seeing it in the office
The team SHALL gather at the café table on Sunday evening for the retrospective, at no token cost. The notes SHALL
appear in the chat, and the Tokens tab and each teammate's card SHALL have a Retrospective section showing last
week's summary, notes, cost and what the owner decided about each suggestion.

#### Scenario: Looking at last week
- **WHEN** the owner opens Leo's card on Monday
- **THEN** its Retrospective section shows Leo's numbers, his three notes and the state of his suggestion (waiting, approved, declined or none)

#### Scenario: Quiet gathering
- **WHEN** the retrospective is skipped for lack of room
- **THEN** the team still gathers and the chat shows only the plain summary

### Requirement: Fails safe
When the office is unsure of the week, the pool, or what a suggestion would change, it SHALL show the plain
summary only and SHALL NOT make a suggestion.

#### Scenario: Unknown pool
- **WHEN** the office cannot tell how much of the growth pool is left
- **THEN** no model call is made and the plain summary is shown
