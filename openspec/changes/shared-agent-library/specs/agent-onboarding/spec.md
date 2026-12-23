# Spec Delta

## ADDED Requirements

### Requirement: Agents the owner creates need no approval
An agent the owner creates in the library SHALL join the office at once. The Hire card SHALL remain only for
agents introduced from outside the office (scheduled or cloud agents), with its current caps and checks.

#### Scenario: Owner-made
- **WHEN** the owner saves a new agent in the library
- **THEN** no card is made in Needs you

#### Scenario: From outside
- **WHEN** an agent introduces itself through the relay
- **THEN** a Hire card is made as before

### Requirement: The Hire card for outside agents holds no rules
The Hire card for an agent introduced from outside the office SHALL keep only a Short line (up to 90 characters) and
a Description (up to 240). It SHALL have no Rules field, no Rules chip and no approval gate on rules; its pop-up
SHALL say "Rules: set in its own instructions".

#### Scenario: An outside agent
- **WHEN** a scheduled agent introduces itself
- **THEN** its Hire card shows Short line and Description only, and its pop-up says "Rules: set in its own instructions"

#### Scenario: Limits
- **WHEN** an introduction carries a short line of 91 characters
- **THEN** it is dropped alone, as before, and the card says no short line yet

## REMOVED Requirements

### Requirement: An introduction can say it was suggested from a thread
**Reason**: Threads no longer propose agents.
**Migration**: None; never built.

### Requirement: A hired teammate's job is a role for threads
**Reason**: Part of the retired suggestion change.
**Migration**: None; never built.
