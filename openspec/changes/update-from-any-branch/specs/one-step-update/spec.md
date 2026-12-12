## ADDED Requirements

### Requirement: The project folder reaches the latest main without losing anything
Before anything else, `parks-update` SHALL bring your project folder to the latest `main` from GitHub, whatever
branch it was left on, and SHALL NOT discard, reset, delete or hide any of your work to do so.

#### Scenario: Already on main
- **WHEN** you run parks-update and the folder is on `main` with nothing unsaved and nothing ahead of GitHub
- **THEN** it catches up to the latest `main` and says so in one line

#### Scenario: Left on a leftover branch
- **WHEN** the folder is on another branch, including one that was never put on GitHub, and nothing is unsaved
- **THEN** it moves to `main`, catches up, and says which branch it left, that the branch is still there, and
  whether that branch has changes GitHub does not have

#### Scenario: Unsaved changes in the folder
- **WHEN** the folder has changes you have not saved
- **THEN** the folder is left exactly as it is, the update continues from a separate clean copy, and one message
  says what was left alone and the one command that would put the folder in order

#### Scenario: Changes that only exist on this computer
- **WHEN** `main` in the folder has changes GitHub does not have, or it cannot simply catch up
- **THEN** the folder is left exactly as it is, the update continues from a separate clean copy, and one message
  says what was left alone and the one command to look at it

#### Scenario: GitHub cannot be reached
- **WHEN** the latest `main` cannot be fetched
- **THEN** nothing is changed, one line says it could not reach GitHub, and the update stops without claiming
  anything is up to date

### Requirement: A separate clean copy keeps the update working
When the folder cannot be moved safely, the update SHALL use a separate copy of the latest `main` kept in the
office's own folder, SHALL keep that copy only as a mirror of GitHub's `main`, and SHALL NOT write anything into
your own folder.

#### Scenario: First time it is needed
- **WHEN** the copy does not exist yet
- **THEN** it is created from the latest `main` and the update continues from it

#### Scenario: It already exists
- **WHEN** the copy exists from an earlier update
- **THEN** it is brought to the latest `main` again, and any change someone made in it is never deleted: if it
  cannot be updated, the message says so and the update stops

### Requirement: The relay and cloud steps run from a clean main
The relay and cloud reporter steps SHALL run from whichever folder was brought to the latest `main`, so they are
not skipped just because your own folder was on another branch.

#### Scenario: Your folder was on another branch
- **WHEN** your folder was moved to `main`, or the clean copy was used, and the relay changed
- **THEN** the relay is put online from that clean `main`, never from the leftover branch

### Requirement: The update ends with the office restarted
`parks-update` SHALL end by restarting the office so the new version is live, and SHALL say plainly whether the
office is running.

#### Scenario: A new version was installed
- **WHEN** the update installed a new version
- **THEN** the office is already restarted by the install and is not restarted a second time

#### Scenario: Nothing was new
- **WHEN** nothing was new
- **THEN** the office is restarted once so a changed setting takes effect, and the last line says it is running

#### Scenario: Another office holds the port
- **WHEN** another office is already using the office's port
- **THEN** the last line says which office answered and the one command that frees the port, says the new version
  is not running yet, and the update does not stop that office itself

### Requirement: The command always starts the same way
The `parks-update` command in your shell SHALL fetch the latest update logic from GitHub each time, so a change
to how updating works never needs another shell change on any computer.

#### Scenario: A computer with the old command
- **WHEN** a computer still has the earlier `parks-update` command
- **THEN** the setup command replaces it in place once, and the install guide shows the one line to paste instead

#### Scenario: After that
- **WHEN** the update logic changes later
- **THEN** every computer gets it on its next `parks-update` with no shell change
