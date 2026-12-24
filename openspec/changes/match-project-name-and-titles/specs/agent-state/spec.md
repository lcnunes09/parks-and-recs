# Spec Delta

## ADDED Requirements

### Requirement: A project can be shown under another project's name
The office SHALL let the owner show one project under the name of another, so that both count as one project in
every view. What agents report SHALL NOT change, a stated project name SHALL still NOT replace a repository's name,
and the choice SHALL be undoable.

#### Scenario: Two names, one project
- **WHEN** the owner shows "ng-cli" under "next-game"
- **THEN** their threads form one group, one card and one count under "next-game"

#### Scenario: Undo
- **WHEN** the owner undoes the choice
- **THEN** the two projects are separate again with their own threads

#### Scenario: No chains
- **WHEN** a project is shown under another that is itself shown under a third
- **THEN** only the first step is used, and the office never loops

#### Scenario: Unknown project
- **WHEN** a choice names a project the office has not heard of
- **THEN** it is refused and nothing changes
