# Spec Delta

## MODIFIED Requirements

### Requirement: Activity notes carry only the basics
An activity note SHALL say only which agent it is about, which work session, which project, what happened,
when it happened and where it came from. It MAY also name the tool being used, include a short status line,
say the session's permission mode (one of a fixed list of Claude Code's modes), and, for a hand-off, name the
roster helper that was started. Anything else sent along SHALL be thrown away before the office uses or saves
the note.

#### Scenario: A complete note is accepted
- **WHEN** the Builder starts running tests in Parks & Recs and the note has every required detail
- **THEN** the office accepts it and keeps exactly those details

#### Scenario: Extra details are thrown away
- **WHEN** a note also includes the words of the prompt or the contents of a file
- **THEN** the office throws those extra details away
- **AND** still accepts the rest of the note if it is otherwise fine

#### Scenario: Permission mode is kept
- **WHEN** a note says the session asks before edits
- **THEN** the office keeps that mode with the note

#### Scenario: Unknown permission mode is dropped
- **WHEN** a note gives a permission mode that is not on the list
- **THEN** the office drops the mode and still accepts the rest of the note

#### Scenario: Helper named on a hand-off
- **WHEN** the Generalist starts the Reviewer as a helper
- **THEN** the hand-off note names the Reviewer as the helper
- **AND** a helper name that is not on the roster is dropped
