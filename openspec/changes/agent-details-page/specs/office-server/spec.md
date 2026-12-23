# Spec Delta

## ADDED Requirements

### Requirement: Descriptions are kept and shared like the owner's other choices
The office SHALL keep the owner's description edits in its own data, show them to every open window at once, and
keep them across restarts. Only the owner's own office window SHALL be able to change one; no agent's note or
introduction can. With sharing on, edits SHALL reach the owner's other computers through the owner's relay, the
newest edit winning for each teammate, and a return to the default SHALL travel the same way. With sharing off,
nothing SHALL be sent.

#### Scenario: Two computers
- **WHEN** the owner edits a description on one computer with sharing on
- **THEN** the other computer shows the same words after its next refresh

#### Scenario: Newest wins
- **WHEN** both computers edited the same entry
- **THEN** both end with the later edit

#### Scenario: Sharing off
- **WHEN** sharing is off
- **THEN** the edit stays on this computer and nothing is sent

#### Scenario: An agent tries
- **WHEN** an agent's note or introduction names a description for an existing teammate
- **THEN** the owner's words are unchanged
