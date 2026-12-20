# Spec Delta

## ADDED Requirements

### Requirement: Waiting rows archive when quiet
A row waiting in line for a teammate with no pull request SHALL move to the Archive after 4 hours without news and
SHALL return when its thread speaks again. A row that has a pull request SHALL be settled only by that pull request.

#### Scenario: A quiet line row
- **WHEN** a thread has waited in line for 5 hours and said nothing
- **THEN** its row is in the Archive as "No news for 4 hours"

### Requirement: A closing note after a merge is not new work
A note within 15 minutes after a pull request merged or closed SHALL leave its row archived.

#### Scenario: Closing note
- **WHEN** a thread speaks 10 minutes after its pull request merged
- **THEN** its row stays archived as "Pull request merged"

### Requirement: Rows show their thread's newest open pull request
A row whose thread has several pull requests SHALL show the newest open one, and an ended one only when all are
ended.

#### Scenario: Several pull requests
- **WHEN** a thread's pull requests 343 to 359 are merged and 368 and 369 are open
- **THEN** its row shows PR 369

### Requirement: Pull requests of every project are read
The office SHALL also read, read-only, the repositories named by its notes, and say they come "from notes".

#### Scenario: Another project's merge
- **WHEN** a note names a repository that was never added by hand and its pull request is merged
- **THEN** the row archives as "Pull request merged"

## MODIFIED Requirements

### Requirement: A row names itself from the best fact the office has
A row SHALL be titled by the name given to the thread, the topic of its feature, a branch a person chose, and
otherwise "Untitled thread in <project> · <short code>". A made-up branch code SHALL never be the title.

#### Scenario: Made-up branch
- **WHEN** a thread has no name and works on "claude/project-thread-0p5qwz" in next-game
- **THEN** its row reads "Untitled thread in next-game · 0p5qwz"

## REMOVED Requirements

### Requirement: Thread ended reason
**Reason**: nothing ever set it; finished threads leave the panel.
