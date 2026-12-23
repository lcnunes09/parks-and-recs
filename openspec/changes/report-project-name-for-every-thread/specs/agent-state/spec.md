# Spec Delta

## ADDED Requirements

### Requirement: A thread's stated project name names its project when nothing else does
For a thread whose session gave no project of its own (a plain home or system folder), the office SHALL use, in this
order: the owner's own name for the project, the project name the thread stated, the area of the teammate's work,
and finally "Other work". A project named from a repository or folder SHALL NOT be renamed by a stated name. A
thread SHALL keep the first project name it stated.

#### Scenario: Cloud project with no repository
- **WHEN** a cloud thread starts in a home folder and states the project name "Next game"
- **THEN** the office shows it under "Next game", not "Other work"

#### Scenario: Repository wins
- **WHEN** a thread in this repository states a different project name
- **THEN** it still shows under the repository's name

#### Scenario: The owner's name wins
- **WHEN** the owner has named that project "Games" from its card
- **THEN** the thread shows under "Games"

#### Scenario: Nothing stated
- **WHEN** a thread starts in a home folder and states no name
- **THEN** it shows under "Other work", as today
