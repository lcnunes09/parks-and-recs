# Spec Delta

## ADDED Requirements

### Requirement: A thread in line keeps its own state
A thread in line SHALL keep the state its own notes give it (working, replied, asking, quiet). Being in line SHALL
NOT change that state, hold the thread back or mark it paused; it only means no desk is shown for it yet. Only a
thread with no work done yet SHALL be counted as waiting.

#### Scenario: A working thread in line
- **WHEN** a thread's latest note says it is working and no desk is free
- **THEN** it counts as working, not as waiting

#### Scenario: Seating order unchanged
- **WHEN** a desk frees up and two threads are in line
- **THEN** the one that arrived first is seated, exactly as before, whatever words each row shows
