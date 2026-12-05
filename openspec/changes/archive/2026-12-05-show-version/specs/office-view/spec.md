# Spec Delta

## ADDED Requirements

### Requirement: The window says which release it is
The top of the office window SHALL show the release the office is running beside the office name, as
"Parks & Recs | v0.7.0", with the release in smaller grey text. The release SHALL be the one installed and
running on this computer. An office that is not running a release SHALL say "dev". Until the window has
reached the office, it SHALL show only "Parks & Recs".

#### Scenario: After an update
- **WHEN** the office is running release v0.7.0 and you open the office window
- **THEN** the top reads "Parks & Recs | v0.7.0"

#### Scenario: Running from a copy of the code
- **WHEN** the office is started from a copy of the code rather than an installed release
- **THEN** the top reads "Parks & Recs | dev"

#### Scenario: Not connected yet
- **WHEN** the window has not reached the office yet
- **THEN** the top reads "Parks & Recs", with no release
