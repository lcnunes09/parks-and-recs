# Spec Delta

## ADDED Requirements

### Requirement: A row names itself from the best fact the office has
A Threads panel row SHALL be titled by, in this order: the name given to the thread, the topic of its feature, the
name of its branch, and only then "Untitled thread". A row SHALL never invent a title.

#### Scenario: Branch instead of untitled
- **WHEN** a thread has no name and no feature but works on the branch "claude/project-thread-0p5qwz"
- **THEN** its row is titled "claude/project-thread-0p5qwz", not "Untitled thread"

#### Scenario: No branch either
- **WHEN** a thread has no name, no feature and no branch
- **THEN** its row reads "Untitled thread"

#### Scenario: A name wins
- **WHEN** a thread has a name and a branch
- **THEN** its row shows the name

### Requirement: A row says when the turn is yours
A row SHALL read "Has an answer for you" when the thread's latest note is a reply meant for you, and "Needs you" when
it is a decision card, even if the note that ends the turn has not arrived. It SHALL return to working when you
send that thread a new message.

#### Scenario: Reply without a closing note
- **WHEN** a thread posts its reply to you and no closing note follows
- **THEN** its row reads "Has an answer for you", not "Working · Thinking"

#### Scenario: A decision card
- **WHEN** a thread posts a decision card for you
- **THEN** its row reads "Needs you"

#### Scenario: You answer
- **WHEN** you send the thread a message
- **THEN** its row reads "Working" again

### Requirement: Steps between steps keep their marks
A row whose work waits for the next role SHALL show every finished step as done and the step it waits for as the next one.
No step the office saw work in SHALL read as not started.

#### Scenario: Waiting for the next role
- **WHEN** a feature's Spec step is finished and nobody holds Build yet
- **THEN** its row says "Waiting for a Builder", Spec shows as done and Build is the next step

#### Scenario: Nothing seen yet
- **WHEN** a feature has no step the office saw work in
- **THEN** all its steps read as not started

### Requirement: The project chat is not a work thread
The office SHALL recognise the project chat session and SHALL NOT ask it for a role, give it a holding place, or count
it as needing you. It SHALL show as a quiet row titled "Project chat" under its project.

#### Scenario: Project chat with no role line
- **WHEN** the project chat session has no role and no feature
- **THEN** its row reads "Project chat", is quiet, and offers no role choice

#### Scenario: A work thread with no role
- **WHEN** a work thread has no role
- **THEN** it still shows "No role yet" and a holding place, as before
