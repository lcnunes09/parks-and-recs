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

### Requirement: How a cloud session started
A cloud session SHALL report how it started only when Claude Code gives a hint the office recognises, and the
card SHALL then show a "Started from" line in plain words. An unknown or missing hint SHALL leave the line out.
The office SHALL NOT claim to know the device the request was typed on.

#### Scenario: From a Claude project
- **WHEN** a cloud session started from a Claude project
- **THEN** its card shows "Started from: A Claude project"

#### Scenario: An unknown start
- **WHEN** the hint is missing or one the office doesn't know
- **THEN** the card has no "Started from" line
