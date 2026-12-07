## MODIFIED Requirements

### Requirement: Your office collects from the relay
When a relay is set up, the office SHALL collect new notes from it and treat them like notes from your computer,
marked as running in the cloud. Without a relay, the office SHALL work as before. Your computer SHALL NOT accept
connections from the internet for this.

#### Scenario: Live within seconds
- **WHEN** a cloud session starts thinking
- **THEN** the office shows it within ten seconds

#### Scenario: No relay
- **WHEN** no relay is set up
- **THEN** the office starts and works as before, with no Cloud crew

## ADDED Requirements

### Requirement: An open line to the relay
The office SHALL open a line to your relay and hear about new notes within about a second. When the line is down
or the relay does not offer it, the office SHALL collect every few seconds, as before, and try the line again.
Listening and collecting together SHALL stay inside the relay's free daily allowance.

#### Scenario: Live within a second or two
- **WHEN** a cloud session starts thinking and the line is open
- **THEN** the office shows it within two seconds

#### Scenario: The line drops
- **WHEN** the line to the relay drops
- **THEN** the office still shows cloud work within ten seconds, and listens again once the relay answers

#### Scenario: Relay not yet updated
- **WHEN** the relay does not offer the line yet
- **THEN** the office collects every few seconds, as before, with no error
