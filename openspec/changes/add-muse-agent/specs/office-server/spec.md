## MODIFIED Requirements

### Requirement: Senders must know the secret key
Every activity note and every live-update connection SHALL include the office's secret key, except notes from
the Muse helper, which SHALL include the Muse helper's own key instead. The Muse key SHALL only be accepted for
Muse helper notes, and the office key SHALL not be accepted for them. Anything without the right key SHALL be
refused without revealing why beyond "not allowed".

#### Scenario: A note without the key is refused
- **WHEN** a program sends an activity note without the secret key
- **THEN** the office refuses it and nothing is recorded

#### Scenario: A wrong key is refused
- **WHEN** a program sends an activity note with the wrong key
- **THEN** the office refuses it with the same "not allowed" answer as a missing key

#### Scenario: The secret key is created on first start
- **WHEN** the office starts for the first time and has no secret key
- **THEN** it creates a new random key and saves it in the owner's private settings file, readable only by the owner

#### Scenario: The Muse key can only move Muse
- **WHEN** a program uses the Muse helper's key to send a note as Claude Code or Codex, to answer a question,
  to read the dashboard or to open a live-update connection
- **THEN** the office refuses it with "not allowed"

#### Scenario: No Muse key means no Muse notes
- **WHEN** Muse has never been connected and a note arrives claiming to be from the Muse helper
- **THEN** the office refuses it with "not allowed"
