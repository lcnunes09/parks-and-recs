# guide-starting-threads Specification

## Purpose

Any project that follows the guide starts its threads so the office reads the right role every time, including threads
started straight from the owner's message.

## Requirements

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

### Requirement: The guide says how a project gets its name
The guide SHALL say the office names a project after its repository, that work with no repository is shown as "Other
work", and that the owner names it from the Projects tab.

#### Scenario: A project with no repository
- **WHEN** an agent or owner reads the section
- **THEN** it says the project shows as "Other work" until named in the Projects tab
- **AND** it gives the allowed characters and length of a name

### Requirement: The owner's default model is recorded and followed
The guide SHALL tell each owner to choose a default model once and record it on a `Default model:` line of the copy-this
block, and SHALL tell agents to start threads on it, to use a lighter model for routine work, and to ask the owner
before using a stronger one.

#### Scenario: A new project starts a thread
- **WHEN** an agent in a project follows the block and starts a thread
- **THEN** it uses the model on the `Default model:` line
- **AND** it does not switch to a stronger model without the owner's approval

#### Scenario: The line says none
- **WHEN** the line is "none" or absent
- **THEN** the agent asks the owner once which model to use and records the answer on the line

#### Scenario: Different owners, different defaults
- **WHEN** an owner of another project reads the guide
- **THEN** it says the Parks & Recs owner's default is only an example and each owner sets their own

#### Scenario: The list stays at its cap
- **WHEN** the shared rules are counted
- **THEN** the model rule is rewritten in place and the count is unchanged

### Requirement: The guide states the branch rule once
The guide's Starting a thread section SHALL hold one statement of how a thread names its branch, in place of any
separate statements. It SHALL say that branches are named `<type>/<topic>`, that a session running on the owner's own
computer is local even when the app names a branch for it and so creates its own branch instead of reusing the app's
name, and that only a cloud thread keeps the name the app gave it. The Technical standards section SHALL keep one line
that points to it.

#### Scenario: The guide states the rule once
- **WHEN** the owner reads the guide
- **THEN** Starting a thread holds the one statement with the local definition, and no other place in the guide gives a different wording

#### Scenario: What makes a session local
- **WHEN** a session reads the statement
- **THEN** it can tell that running on the owner's own computer, in a folder there, makes it local, and running in a cloud environment makes it a cloud thread
