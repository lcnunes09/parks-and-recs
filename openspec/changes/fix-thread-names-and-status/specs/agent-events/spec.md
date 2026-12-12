# Spec Delta

## ADDED Requirements

### Requirement: Notes may carry the branch name and the session's chat kind
A note MAY carry the name of the session's branch, only when it is letters, numbers, dashes, dots and slashes, at most 80
characters long; any other value SHALL be dropped without refusing the note. A note MAY say that the session is the
project chat; any other value SHALL be dropped.

#### Scenario: A plain branch name
- **WHEN** a note carries the branch "claude/project-thread-0p5qwz"
- **THEN** the office keeps it

#### Scenario: A branch name with odd characters
- **WHEN** a note carries a branch with spaces, quotes or more than 80 characters
- **THEN** the branch is dropped and the note is still accepted

#### Scenario: Project chat
- **WHEN** a note says the session is the project chat
- **THEN** the office treats the session as the project chat
