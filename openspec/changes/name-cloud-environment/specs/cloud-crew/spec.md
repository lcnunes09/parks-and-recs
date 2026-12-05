## ADDED Requirements

### Requirement: Which cloud environment
A cloud session SHALL report the name you gave its environment in `OFFICE_ENVIRONMENT`, and its card SHALL
read "Claude's cloud · <name>" under "Runs on". A name SHALL be accepted only under the same rule as a computer
name (short, one line, plain characters); anything else SHALL be dropped. Without a name the card SHALL read
"Claude's cloud".

#### Scenario: Two environments
- **WHEN** one cloud environment sets `OFFICE_ENVIRONMENT=Default` and another sets `OFFICE_ENVIRONMENT=Locked`
- **THEN** a session in the first shows "Claude's cloud · Default" and a session in the second shows
  "Claude's cloud · Locked"

#### Scenario: Not named
- **WHEN** an environment has no `OFFICE_ENVIRONMENT`
- **THEN** its sessions show "Claude's cloud", as before

#### Scenario: A name that isn't a label
- **WHEN** `OFFICE_ENVIRONMENT` holds a line break or more than the allowed length
- **THEN** the name is dropped and the card shows "Claude's cloud"

### Requirement: Where a cloud request came from
A cloud session's card SHALL show a "Started from" line from Claude Code's start code: known codes in plain
words, unknown short plain codes as they are, and nothing otherwise. The office SHALL NOT claim to know the
phone or computer the request was typed on.

#### Scenario: From a Claude project
- **WHEN** a cloud session started from a Claude project
- **THEN** its card shows "Started from: A Claude project"

#### Scenario: A start the office doesn't know yet
- **WHEN** the start code is `remote_mobile` and the office has no words for it
- **THEN** the card shows "Started from: remote_mobile"

#### Scenario: Not a plain code
- **WHEN** the start code is longer than 32 characters or holds a space or a slash
- **THEN** the card has no "Started from" line

#### Scenario: No code
- **WHEN** the session gives no start code
- **THEN** the card has no "Started from" line
