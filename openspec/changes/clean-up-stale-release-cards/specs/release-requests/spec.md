## ADDED Requirements

### Requirement: A resend reuses the card
When the Release keeper asks again for a version that already has a live card in that project, the office SHALL
refresh that card instead of opening another. A stopped card SHALL read the checks again and show the new result.

#### Scenario: Same version asked twice
- **WHEN** a card for v0.23.2 is open and the same project asks again for v0.23.2
- **THEN** no second card opens, the existing card stays where it is, and the asker is told the card is already open

#### Scenario: A stopped card is given another try
- **WHEN** the card for the asked version is stopped
- **THEN** it reads the checks again, shows the new result, and its three-day expiry count starts again

#### Scenario: A different version
- **WHEN** the project asks for another version while a card is open
- **THEN** the older card is replaced by the new one, as the board rules say

#### Scenario: Asked again with no version
- **WHEN** the asker names no version and a live card already exists
- **THEN** the existing card is refreshed, and the proposed version may update, never a second card

### Requirement: The asker reads what became of its card
The status the asker can read SHALL use the same four reasons: when its card is replaced, superseded or expired the
asker SHALL read **replaced**, **superseded** (with the public link to the version that went out) or **expired**, with
a short plain reason, and SHALL NOT read anything from the owner's computer.

#### Scenario: Superseded
- **WHEN** the card an asker was waiting on is closed because a newer version went out
- **THEN** the asker reads that its card was superseded and the public link to the version that went out

#### Scenario: Nothing private
- **WHEN** the office reports one of these words
- **THEN** it sends only the word, the public link where there is one, and a short reason
