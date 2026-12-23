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

## REMOVED Requirements

### Requirement: An introduction can say it was suggested from a thread
**Reason**: Threads no longer propose agents.
**Migration**: None; never built.

### Requirement: A hired teammate's job is a role for threads
**Reason**: Part of the retired suggestion change.
**Migration**: None; never built.
