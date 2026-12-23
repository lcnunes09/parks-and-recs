# Spec Delta

## ADDED Requirements

### Requirement: The library is kept, shared and served
The office SHALL keep every agent version in its own data, show changes to every open window at once and keep
them across restarts. With sharing on, versions SHALL reach the owner's other computers and the shared address
through the owner's relay; the newest change wins per agent. With sharing off nothing SHALL be sent and no address
exists. Reading the shared address SHALL count in the relay's usage watch.

#### Scenario: Two computers
- **WHEN** the owner edits an agent on one computer with sharing on
- **THEN** the other computer shows the same version after its next refresh

#### Scenario: Sharing off
- **WHEN** sharing is off
- **THEN** nothing is sent and the Connections copy says the library address needs sharing

#### Scenario: Restart
- **WHEN** the office restarts
- **THEN** every agent keeps its version and history

### Requirement: Computers keep local helpers up to date
When the owner updates a computer, the office SHALL refresh the helper files used by sessions on that computer from
the library, with the version in each.

#### Scenario: Update
- **WHEN** the owner runs the update after editing the Reviewer
- **THEN** the computer's Reviewer helper carries the new rules and version
