# Spec Delta

## ADDED Requirements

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
the repository, cannot read checks, or the reading failed) SHALL move to the Archive after 4 hours with no news. A
pull request that is merely not read yet SHALL NOT start this. A row whose pull request is read and open SHALL stay
until that pull request ends, whatever the quiet time.

#### Scenario: Unreadable pull request, closed thread
- **WHEN** a row is waiting for a Reviewer, its pull request shows "Checks not read" because the token cannot see
  the repository, and 4 hours pass with no news
- **THEN** the row moves to the Archive with the reason "No news for 4 hours"

#### Scenario: Not read yet
- **WHEN** a row's pull request shows "Checks not read" with the reason "not read yet" and 5 hours pass with no news
- **THEN** the row stays, and is judged again once the pull request is read

#### Scenario: A readable open pull request
- **WHEN** a row waiting for a Reviewer has an open pull request whose status is read, and 8 hours pass with no news
- **THEN** the row stays at home until that pull request merges or closes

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
