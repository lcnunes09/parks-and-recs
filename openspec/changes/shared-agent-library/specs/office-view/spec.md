# Spec Delta

## ADDED Requirements

### Requirement: The owner creates and edits agents on Details
The Details view SHALL offer **New agent** and an editor for every agent: name, short line, description, rules
(with the four parts offered as headings), model, projects it is recommended for, and "Share with all projects".
It SHALL show the version, who and when it changed, the history with Restore, and **Use the default** where one
exists. One agent is edited at a time.

#### Scenario: Create
- **WHEN** the owner presses New agent, fills the fields and saves
- **THEN** the agent is in the list at version 1 and no approval card is made

#### Scenario: Edit and restore
- **WHEN** the owner edits an agent and later restores an older version
- **THEN** the list shows the newest version number and the older words

#### Scenario: Short line and pop-up
- **WHEN** the owner opens an agent from a row
- **THEN** the short line is on the row and the description and rules are in a pop-up

### Requirement: Rows say which version a thread ran
A thread's row SHALL show the agent and version the thread reported, labelled as reported. When the library has a
newer version, the row SHALL say so quietly. This SHALL never be an alert and never counted in Needs you.

#### Scenario: Newer version
- **WHEN** a thread reported version 3 and the library is at 5
- **THEN** its row says "reported v3" with a quiet note that v5 exists

#### Scenario: No report
- **WHEN** a thread names no agent
- **THEN** the row shows nothing extra

### Requirement: Connections gives the owner's copy with the library line
The Connections card's copy for a cloud project SHALL include the library address line, and SHALL say that each
cloud project pastes it once.

#### Scenario: Copy
- **WHEN** the owner copies the rules for a cloud project
- **THEN** the copy has the library line and the current guide version

## REMOVED Requirements

### Requirement: Ask for a specific teammate
**Reason**: Threads start working without waiting, so an approval card changes nothing and makes the owner say the same thing twice.
**Migration**: None; never built. The owner creates agents on Details.
