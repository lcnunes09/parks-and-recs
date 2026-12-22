# Spec Delta

## Purpose
Any project that follows the guide starts its threads so the office reads the right role every time, including threads
started straight from the owner's message.

## ADDED Requirements

### Requirement: The shared rules say how to start a thread
The first shared rule SHALL name the eight roles, tell the starter to begin the title with the role and a colon, tell
it to put the two lines `Role: <role>` and `Feature: <topic or none>` at the very top of the instructions it writes, say
that Generalist is the answer when no other role fits, and say that a thread started straight from the owner's message
relies on its title.

#### Scenario: A cloud project reads only the block
- **WHEN** an agent in a cloud project reads the pasted block and starts a thread
- **THEN** it can name the role from the eight in the rule without opening the guide
- **AND** it writes the title tag and the two lines

#### Scenario: The role is unclear
- **WHEN** the work does not clearly belong to one role
- **THEN** the rule tells the starter to use Generalist

#### Scenario: The thread starts from the owner's message
- **WHEN** a thread is started directly on the owner's own message and no instructions can be written
- **THEN** the rule tells the starter that the title tag carries the role

#### Scenario: The list stays at its cap
- **WHEN** the shared rules are counted
- **THEN** there are no more lines than before this change

### Requirement: The guide says when to use each role
The guide's "Starting a thread" section SHALL have a table of the eight roles with one line each on when to use it, and
SHALL say why both the title tag and the two lines are used.

#### Scenario: Choosing a role
- **WHEN** an agent reads the section
- **THEN** each of the eight roles has a line saying what it does and when to use it

#### Scenario: Only one of the two is present
- **WHEN** a thread has the title tag but not the lines, or the lines but not the tag
- **THEN** the section says the office still reads the role from the one present
- **AND** it says a thread with neither is seated as a Generalist with its role not chosen and flagged for the owner

### Requirement: Projects learn the rule changed
The guide version SHALL go up by one with a change-list entry, so a project on the earlier version is asked to update.

#### Scenario: A project is behind
- **WHEN** a project follows version 3 and the guide is at version 4
- **THEN** the change list says what changed and what the project does
