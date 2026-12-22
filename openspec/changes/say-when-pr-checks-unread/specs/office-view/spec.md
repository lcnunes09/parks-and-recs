# Spec Delta

## ADDED Requirements

### Requirement: A pull request that could not be read says so, quietly
A thread row with a pull request, and its entry on Board, SHALL show one short grey line in place of the status chip
when the pull request is open, not a draft, and its status could not be read. The line SHALL say its checks were not
read, with the reason on hover or tap: the token cannot see the repository, cannot read checks, the read failed, or
not read yet.

#### Scenario: The token cannot see the repository
- **WHEN** a thread's open pull request is in a repository the read token cannot see
- **THEN** its row and Board card show "Checks not read", and the reason says the token cannot see this repository

#### Scenario: The token cannot read checks
- **WHEN** the pull request reads fine but the token cannot read checks
- **THEN** a conflict still shows as "Needs an update from main", and otherwise the row shows "Checks not read"
  with the reason that the token cannot read checks

#### Scenario: A failed read
- **WHEN** reading one pull request's details fails
- **THEN** that row shows "Checks not read" with the reason that the read failed, and no other row changes

#### Scenario: Not read yet
- **WHEN** a pull request is open and the office has not read it yet in this pass
- **THEN** its row shows "Checks not read" with the reason "not read yet", and the line goes away once it is read

#### Scenario: A read pull request
- **WHEN** the office read an open pull request and has a status for it
- **THEN** the status chip shows as before and no not-read line shows

#### Scenario: A draft, merged or closed pull request
- **WHEN** a pull request is a draft, merged or closed
- **THEN** no not-read line shows

### Requirement: The not-read line is silent and never claims a pull request is fine
The not-read line SHALL NOT count in Needs you, light the lantern or siren, make a sound, or change the row's height.
The office SHALL NOT show "Ready to merge" or any other status for a pull request it did not read.

#### Scenario: Never loud
- **WHEN** one or many rows show "Checks not read"
- **THEN** the Needs you count, the lantern, the siren and the sounds are unchanged

#### Scenario: Never called fine
- **WHEN** an open pull request was not read
- **THEN** it shows no "Ready to merge" or other status, only the not-read line

### Requirement: Ready to merge counts only pull requests whose checks were read
The list of pull requests ready to merge SHALL include only pull requests whose merge state and checks were read
and found clean and passing. When open pull requests exist whose checks were not read, the list SHALL say how many
were not read, quietly, in the same grey as the row line.

#### Scenario: A pull request whose checks were not read
- **WHEN** an open pull request has no reading of its checks
- **THEN** it is not counted as ready to merge, and the list says "1 not read"

#### Scenario: Everything was read
- **WHEN** every open pull request was read
- **THEN** the list shows no "not read" count

### Requirement: The page says when it is older than the office
When the office reports a release different from the one the page was loaded under, the window SHALL show one quiet
line at the top, "A new version is ready", with a Reload button. The window SHALL NOT reload by itself, and the line
SHALL NOT count in Needs you or make any sound. The line SHALL go away when the page is reloaded.

#### Scenario: The office was updated while the page was open
- **WHEN** the window was loaded under v0.19.2 and the office now reports v0.20.0
- **THEN** the top shows "A new version is ready" with a Reload button, and nothing reloads on its own

#### Scenario: The same release
- **WHEN** the office restarts and still reports the release the page was loaded under
- **THEN** no new-version line shows

#### Scenario: Running from a copy of the code
- **WHEN** the office reports "dev" before and after a restart
- **THEN** no new-version line shows

#### Scenario: Reload
- **WHEN** the owner presses Reload
- **THEN** the page reloads, shows the new release, and the line is gone
