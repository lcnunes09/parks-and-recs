# Spec Delta

## ADDED Requirements

### Requirement: A thread naming a library agent shows that agent
A thread whose role names an agent in the library (ignoring case and spacing, nothing more) SHALL show that
agent's portrait and name on its desk. A name that matches nothing SHALL be held as having no role, as today. The
office SHALL NOT guess a match and SHALL NOT seat a thread by reading its text.

#### Scenario: A match
- **WHEN** a thread's role is "iOS builder" and the library has that agent
- **THEN** the desk shows the iOS builder

#### Scenario: No match
- **WHEN** a thread names an agent that is not in the library
- **THEN** it is held as no role and keeps its history

## REMOVED Requirements

### Requirement: A thread naming a hired job is seated on that teammate
**Reason**: Part of the retired suggestion change.
**Migration**: None; never built. Library agents take its place as labels.
