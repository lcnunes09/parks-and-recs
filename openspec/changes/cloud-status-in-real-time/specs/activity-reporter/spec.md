## ADDED Requirements

### Requirement: A cloud turn's last word gets out
In the cloud, the note that a turn ended (Replied) and the note that a session ended SHALL be sent before the
session moves on, so they are not lost when the cloud pauses or stops the session. Waiting for them SHALL take
at most 2 seconds, and a relay that is down or slow SHALL NOT stop the session. Every other note SHALL stay a
background send. On your own computers nothing changes.

#### Scenario: A cloud thread finishes its turn
- **WHEN** a cloud thread answers you and its turn ends
- **THEN** the relay holds the Replied note, even if the session is paused right after

#### Scenario: The relay is down at the end of a turn
- **WHEN** the relay cannot be reached as a cloud turn ends
- **THEN** the session carries on after at most 2 seconds, with no error shown

#### Scenario: Tool calls are not slowed
- **WHEN** a cloud session starts a tool
- **THEN** it does not wait for the note to be sent

### Requirement: Notes keep their exact moment
Each note SHALL carry its time to the thousandth of a second, so notes sent close together keep their order.

#### Scenario: Two notes in one second
- **WHEN** a tool finishes and the turn ends 200 milliseconds later
- **THEN** the two notes carry times 200 milliseconds apart
