# Spec Delta

## ADDED Requirements

### Requirement: A thread with no project name shows a quiet warning
A thread row whose project could not be named SHALL show the quiet line "Needs fixing: no project name", in the
same style as "Needs fixing: no title" and "no role". Several missing parts SHALL share one line. The line SHALL
NOT count as Needs you and SHALL disappear as soon as a name is known.

#### Scenario: Never an alert
- **WHEN** a row shows the warning
- **THEN** it is not orange and adds nothing to the lantern, the tab title or the sound

#### Scenario: One part missing
- **WHEN** a thread has a title and a role but no project name
- **THEN** its row says "Needs fixing: no project name" and the Needs you count stays as it was

#### Scenario: Several parts missing
- **WHEN** a thread has none of title, role and project name
- **THEN** its row says "Needs fixing: no title, no role and no project name"

#### Scenario: The owner names it
- **WHEN** the owner gives the project a name from its card
- **THEN** the warning disappears from every row of that project

### Requirement: Connections names the cloud projects that still need the rules
The Connections card SHALL list by name the cloud projects that still need the rules block, each with the existing
one-tap Copy. Where the office cannot tell, it SHALL say so instead of guessing, and SHALL show no state mark.

#### Scenario: One project behind
- **WHEN** a cloud project's threads report no project name and no rules version
- **THEN** the card says "These projects still need the rules: <name>" with a Copy button

#### Scenario: Up to date
- **WHEN** a cloud project's threads state their name and report the current version
- **THEN** its row says the rules are current, with no Copy offered by default

#### Scenario: Cannot tell
- **WHEN** a project has reported nothing the office can compare
- **THEN** its row says the office cannot read the project's instructions, so it cannot tell

#### Scenario: Not a request
- **WHEN** projects still need the rules block
- **THEN** the Needs you count, the lantern and the alert sound are unchanged
