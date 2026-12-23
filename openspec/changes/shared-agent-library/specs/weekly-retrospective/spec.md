# Spec Delta

## ADDED Requirements

### Requirement: A suggestion about a teammate's rules is a proposed version
A suggestion to change a teammate's own instructions SHALL be shown as a proposed new version of that agent in the
library, as before and after. Accept SHALL save it as the next version; Not now SHALL leave the library unchanged.
A suggestion SHALL NOT change the agent's model or tools, and SHALL NOT widen what it may do.

#### Scenario: The card
- **WHEN** a suggestion is waiting
- **THEN** a calm card in Needs you names the agent and the proposed version number, shows the changed lines as
  before and after, says "Tools and model stay the same.", and offers "Accept as version N" and "Not now"

#### Scenario: Accept
- **WHEN** the owner accepts a suggestion for the Builder at version 4
- **THEN** the Builder is version 5 with the suggested words and version 4 is in its history

#### Scenario: Not now
- **WHEN** the owner declines it
- **THEN** the library is unchanged

#### Scenario: A widening suggestion
- **WHEN** a suggestion would add a tool or change the model
- **THEN** it is not offered

#### Scenario: Seen where it belongs
- **WHEN** the owner opens that agent on Details
- **THEN** suggestions are listed as pending, accepted (with the version each made) and declined
