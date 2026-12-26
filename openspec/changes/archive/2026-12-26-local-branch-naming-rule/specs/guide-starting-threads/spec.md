## ADDED Requirements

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
