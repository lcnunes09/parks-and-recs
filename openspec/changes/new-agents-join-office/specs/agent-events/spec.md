## ADDED Requirements

### Requirement: Introductions are not activity
An introduction SHALL be accepted only from a way that can ask for a hire and nothing else. It SHALL carry only the
facts listed for onboarding, each short, plain, one line and free of anything that looks like a secret. Anything
else sent along SHALL be thrown away. An introduction SHALL NOT move any agent in the office.

#### Scenario: Extra details
- **WHEN** an introduction also carries a prompt or file contents
- **THEN** those are thrown away and the rest is kept

#### Scenario: A secret in a field
- **WHEN** a field looks like a key or token
- **THEN** the introduction is refused with a message that does not repeat the value

### Requirement: Only the owner's computer approves
Only the owner's own office, using the key for her computers, SHALL be able to approve, change or let go of a hire.
The key that cloud sessions and scheduled tasks hold SHALL be able to ask for a hire and to report, and nothing else.

#### Scenario: A cloud session tries to approve
- **WHEN** something using the cloud key tries to approve a hire
- **THEN** it is refused and nothing changes

### Requirement: Notes from unknown names are held aside
Notes from a name that is not on the team, hired or let go SHALL be kept for 24 hours and SHALL NOT be shown as a
teammate. They SHALL be used only if the owner hires that name.

#### Scenario: Held notes count after hiring
- **WHEN** the owner hires a name whose notes were held
- **THEN** its recent notes show in its history
