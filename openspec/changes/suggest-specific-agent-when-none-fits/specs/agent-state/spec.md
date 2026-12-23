# Spec Delta

## ADDED Requirements

### Requirement: A thread naming a hired job is seated on that teammate
The office SHALL seat a thread whose job label matches a hired teammate's job (ignoring case and spacing, nothing
more) on that teammate. A hired teammate SHALL take one thread at a time; further threads wait in the existing
"working, no desk yet" way. The office SHALL NOT make extras of hired teammates and SHALL NOT guess a match.

#### Scenario: A match
- **WHEN** a hired "Thumbnail designer" is free and a thread names that job
- **THEN** the thread is seated on that teammate and the card shows the job

#### Scenario: Busy
- **WHEN** the teammate already has a thread
- **THEN** the new thread waits and no extra is made

#### Scenario: No match
- **WHEN** a thread names a job nobody was hired for
- **THEN** it is held as having no role, as today, and offers the choice to ask for a specific teammate

#### Scenario: Let go
- **WHEN** the teammate is let go while a thread is seated
- **THEN** that thread becomes a no-role row and keeps its history
