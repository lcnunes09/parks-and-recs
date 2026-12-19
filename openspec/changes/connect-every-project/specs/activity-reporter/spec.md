# Spec Delta

## ADDED Requirements

### Requirement: One setup per computer covers every Claude app and project
The setup command SHALL connect every way Claude Code runs on the computer to the office, not only the terminal.
On a Windows computer using Ubuntu it SHALL also offer to connect the Windows desktop app. It SHALL show exactly
what it adds, keep a backup and change nothing it does not own. After it has run, a new project or a new chat
SHALL need no step of its own.

#### Scenario: A new project needs nothing
- **WHEN** the owner starts a session in a project she has never used before, on a computer that was set up
- **THEN** the session shows in the office with no per-project or per-chat step

#### Scenario: The Windows desktop app is offered
- **WHEN** the setup runs in Ubuntu on a Windows computer that has the Windows desktop app
- **THEN** it offers to connect that app too, and says which settings file it would change

### Requirement: The connection repairs itself on update
Every update of the office SHALL check the computer's connection and, when part of it has gone missing (for
example a settings file was replaced), SHALL put it back, keeping a backup, and SHALL say so in one line. When
the connection is already complete it SHALL change nothing and say nothing.

#### Scenario: A settings file was reset
- **WHEN** the owner's personal settings lost the office's entries and she runs the update
- **THEN** the entries come back, a backup is kept, and the update says the connection was repaired

#### Scenario: Nothing to repair
- **WHEN** the update runs on a computer whose connection is complete
- **THEN** no file changes and no repair message appears

### Requirement: A project that switches hooks off is reported, not worked around
When a project, or the organisation that manages the computer, switches reporting hooks off, the office SHALL NOT
try to override it. It SHALL show that project as not connected, with the reason when it is known.

#### Scenario: Hooks switched off in a project
- **WHEN** a project's own settings switch all hooks off
- **THEN** the Connections card lists that project as "Hooks are switched off in this project" and nothing is overridden

### Requirement: Spotting projects that never reported
The office SHALL compare the project folders named in this computer's own Claude session records with the projects
that have reported, and list the ones that have not. It SHALL read only the folder names and the times of last
use for this, never what a session holds, and SHALL NOT send either off the computer.

#### Scenario: A project never reported
- **WHEN** the session records show a project folder used today that has never reported to the office
- **THEN** the Connections card lists it as not connected, with the likely reason and its fix

#### Scenario: Nothing inside the records is read
- **WHEN** the office builds that list
- **THEN** it uses only folder names and times, and no message, file or prompt text
