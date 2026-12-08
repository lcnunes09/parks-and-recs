# Spec Delta

## ADDED Requirements

### Requirement: An extra walks in and walks out
An extra SHALL walk in from the door to the new-hires desk when they join, and walk back to the door and leave when
their thread is done. Their desk SHALL become free as the leaving walk starts. With reduced motion, they appear
and disappear without a walk.

#### Scenario: Leaving walk
- **WHEN** an extra's thread ends
- **THEN** they say they are finished, walk to the door and leave, and their desk is free

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and an extra joins
- **THEN** they appear at the desk without walking

### Requirement: Extras live like the team while they are here
While their thread runs, an extra SHALL take part in office life like the main team: they can chat with others at
the café when free, and nobody's needs or the tokens budget change for them.

#### Scenario: Free extra at the café
- **WHEN** an extra is free between tasks and another teammate is at the café
- **THEN** they can talk, and no tokens are used
