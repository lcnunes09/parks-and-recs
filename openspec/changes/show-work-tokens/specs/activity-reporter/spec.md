## ADDED Requirements

### Requirement: Token counts come from the session's own log
At the end of a turn, when a helper finishes and when a session ends, the reporter SHALL read that session's (or
that helper's) log on the same computer and send only the totals of the token counts Claude Code wrote there,
per model. It SHALL count each answer once, SHALL count only the answers of that session, and SHALL NOT send or
keep any other part of the log. If the log cannot be read, the note SHALL go without counts.

#### Scenario: Only numbers leave the log
- **WHEN** a turn ends in a session whose log holds a prompt with a password and a file of code
- **THEN** the note carries the token totals per model and no other text from the log

#### Scenario: An answer written in several pieces is counted once
- **WHEN** the log holds one answer split over three lines that repeat the same counts
- **THEN** the totals count that answer once

#### Scenario: A helper's tokens are its own
- **WHEN** the Reviewer, on the roster, finishes as a helper of Sam
- **THEN** the note carries the Reviewer's own log totals, and Sam's totals do not include them

#### Scenario: No log
- **WHEN** the session's log is missing or unreadable
- **THEN** the note is sent without token counts and Claude Code carries on normally

#### Scenario: A long session stays quick
- **WHEN** the session's log is very large
- **THEN** the reporter reads only what was added since it last counted, and still finishes within its time limit
