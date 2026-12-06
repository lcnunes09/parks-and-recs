## ADDED Requirements

### Requirement: Say when the relay refuses your office
When the relay turns away your office's reads because of its key, the office SHALL say so once in its log and
SHALL show "Read key refused. See docs/cloud-crew.md" in the Cloud crew part of Team. The window SHALL learn
only whether the key was refused, never the key or the relay's address.

#### Scenario: Wrong read key
- **WHEN** the office asks the relay for notes and the relay refuses its key
- **THEN** the office's log says the relay refused the read key, and Team shows "Read key refused. See docs/cloud-crew.md"

#### Scenario: Still wrong
- **WHEN** the relay keeps refusing on every ask
- **THEN** the log line appears only once

#### Scenario: Fixed
- **WHEN** the relay was refusing and then answers a read
- **THEN** the log says the relay lets the office in again, and Team goes back to "No cloud sessions right now" or the crew

#### Scenario: A window opened later
- **WHEN** you open the office window while the relay is refusing
- **THEN** Team already shows "Read key refused. See docs/cloud-crew.md"

#### Scenario: Relay down
- **WHEN** the relay cannot be reached
- **THEN** Team does not say the key was refused
