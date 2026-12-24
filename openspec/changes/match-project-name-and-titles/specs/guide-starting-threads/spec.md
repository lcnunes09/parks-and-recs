# Spec Delta

## ADDED Requirements

### Requirement: The project line carries the project's exact own name
The shared rules SHALL say that the `Project:` value (and the bracketed name at the end of a title) is the project's own
name as the owner knows it, as written in the project's instructions, and never an abbreviation, a command line tool's
name or a repository nickname. The copy-this block SHALL show where the project writes its name once.

#### Scenario: A tool name is not a project name
- **WHEN** a project has a command line tool with a short name
- **THEN** the rules tell its threads to state the project's name, not the tool's

#### Scenario: Version
- **WHEN** the rules change
- **THEN** the guide version is 8 and its changes list says what a project does about it
