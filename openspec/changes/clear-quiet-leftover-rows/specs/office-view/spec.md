# Spec Delta

## ADDED Requirements

### Requirement: A row with no notes of its own never borrows its teammate's news
A work row whose current thread has no notes of its own (for example because the thread ended) SHALL count its quiet
time from its own last news only, never from another thread of the same teammate, in any project. Once it has been
quiet for the usual time it SHALL move to the Archive, and it SHALL come home when its own thread speaks again or a
new step starts.

#### Scenario: Another thread of the same teammate keeps talking
- **WHEN** a work row shows only "Quiet", has no pull request, its own thread was last heard 5 hours ago, and
  another thread of the same teammate (in another project) sent news 1 minute ago
- **THEN** the row moves to the Archive with the reason "No news for 45 minutes"

#### Scenario: Still inside the quiet time
- **WHEN** the same row's own thread was last heard 30 minutes ago
- **THEN** the row stays at home

#### Scenario: Its own thread speaks again
- **WHEN** an archived row's own thread sends news
- **THEN** the row is home again

#### Scenario: Rows with notes of their own are unchanged
- **WHEN** a work row's thread is sending notes
- **THEN** it is judged by those notes, as before

### Requirement: A work row shows the title of its current thread
A work row SHALL show the title of the thread of its current step, without the role tag at the start of the title,
whenever the office knows that title. When the row is between steps it SHALL show the title of the last step's
thread. When no title is known it SHALL show the readable feature label, as before. The Archive, Chat and the
"Show me" link SHALL use the same text.

#### Scenario: A quick fix
- **WHEN** a work row's feature label is "bats-shellcheck" and its thread is titled "Quick fix: Shellcheck errors in
  CLI tests"
- **THEN** the row shows "Shellcheck errors in CLI tests" and not "Bats shellcheck"

#### Scenario: The next step starts
- **WHEN** the Builder thread of the same work starts after the Spec writer's thread
- **THEN** the row shows the Builder thread's title

#### Scenario: Between steps
- **WHEN** the Builder finished, nobody holds the work yet and the Reviewer has not started
- **THEN** the row shows the Builder thread's title

#### Scenario: No title known
- **WHEN** no title reached the office for the work's threads
- **THEN** the row shows the readable feature label and no "Needs fixing: no title" warning
