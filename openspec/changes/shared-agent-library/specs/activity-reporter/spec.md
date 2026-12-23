# Spec Delta

## ADDED Requirements

### Requirement: The agent and version a thread followed are reported
When a thread's top lines name an agent and a whole-number version, the reporter SHALL send only those two plain
values. A bad name or version SHALL be dropped on its own without losing the rest.

#### Scenario: Reported
- **WHEN** a thread's top lines name the iOS builder at version 4
- **THEN** the office learns the agent and version 4 and nothing else from that line

#### Scenario: Not a number
- **WHEN** the version is not a whole number
- **THEN** the version is dropped and the other top lines are read as usual

## REMOVED Requirements

### Requirement: A plain job label is read as the role when it is not one of the eight
**Reason**: Part of the retired suggestion change; threads no longer use a free job label as a role.
**Migration**: None; it was never built.
