# Spec Delta

## ADDED Requirements

### Requirement: Unknown work rotates through free teammates
When a new thread does not say what kind of work it is, the office SHALL give it the next free teammate after
the one given to the previous thread of unknown work, in the team's usual order, wrapping around at the end,
starting with the first teammate when there is no previous one. Every office SHALL make the same choice from
the same notes. This replaces the rule that unknown work always goes to the first free teammate.

#### Scenario: Unknown threads spread across the team
- **WHEN** three threads of unknown work start one after another, each finishing before the next begins
- **THEN** they go to Sam, Iris and Amara in turn

#### Scenario: The rotation wraps around
- **WHEN** the last teammate in the usual order received the previous unknown thread and a new one starts
- **THEN** the new thread goes to the first teammate in the order, if they are free

#### Scenario: A busy teammate is skipped
- **WHEN** the next teammate in the rotation already has a thread
- **THEN** the new thread goes to the next free teammate after them, and nobody is given two threads

#### Scenario: Everyone busy still brings an extra
- **WHEN** every regular teammate has a thread and another unknown thread starts
- **THEN** an extra teammate appears for it and the rotation does not move

#### Scenario: Known work does not move the rotation
- **WHEN** a spec thread goes to Iris between two unknown threads
- **THEN** the second unknown thread goes to the teammate after the one the first unknown thread received, not after Iris

#### Scenario: The same rotation on every computer
- **WHEN** the owner opens the office on two computers that receive the same notes
- **THEN** every thread shows on the same teammate on both

#### Scenario: A thread keeps its teammate
- **WHEN** a thread started on Iris by rotation begins a new turn an hour later
- **THEN** the office still shows it on Iris
