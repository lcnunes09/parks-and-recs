# Spec Delta

## ADDED Requirements

### Requirement: A pull request's row says quietly when it needs an update, fails its checks or is ready to merge
A thread row with a pull request, and that pull request's card on Board, SHALL show one quiet status beside the
badge while the pull request is open and not a draft: "Needs an update from main" (merge conflicts), "Checks
failing" or "Ready to merge" (checks passed and no conflicts), the first that applies. Both places SHALL use the
same words, with no check names or reasons. In every other case no status shows.

#### Scenario: Merge conflicts
- **WHEN** a thread's open pull request has merge conflicts with the main line of work
- **THEN** its row shows "Needs an update from main" beside the pull request badge, and keeps showing what the agent is doing

#### Scenario: Failing checks
- **WHEN** an open pull request without conflicts has a failed automatic check
- **THEN** its row and its Board card show "Checks failing"

#### Scenario: Conflicts and failing checks together
- **WHEN** an open pull request has merge conflicts and a failed check
- **THEN** only "Needs an update from main" shows

#### Scenario: Green and clean
- **WHEN** an open pull request has all its checks passed and merges cleanly
- **THEN** its row and its Board card show "Ready to merge"

#### Scenario: Checks still running
- **WHEN** an open pull request without conflicts has checks that are still running
- **THEN** no status shows

#### Scenario: A draft
- **WHEN** a pull request is a draft
- **THEN** no status shows, even if it has merge conflicts

#### Scenario: Several rows, one pull request
- **WHEN** more than one row carries the same pull request badge
- **THEN** each of those rows shows the same status

### Requirement: The status clears by itself
A pull request's status SHALL change or go away as soon as the office reads that the pull request is different,
with no tap from the owner. A merged or closed pull request SHALL show no status and its work SHALL move to the
Archive as before; archived work shows no status.

#### Scenario: The agent fixes the conflicts
- **WHEN** a pull request that showed "Needs an update from main" no longer has merge conflicts at the next reading
- **THEN** that status goes away or becomes "Checks failing" or "Ready to merge", whichever is now true

#### Scenario: Checks go from failing to passing
- **WHEN** a pull request that showed "Checks failing" has all checks passed at the next reading
- **THEN** its row shows "Ready to merge"

#### Scenario: The owner merges it
- **WHEN** the owner merges a pull request that showed "Ready to merge"
- **THEN** the status goes away and the work moves to the Archive

#### Scenario: Closed without merging
- **WHEN** a pull request that showed "Checks failing" is closed
- **THEN** the status goes away and the work moves to the Archive

### Requirement: The statuses never ask anything of the owner unless she can act
No status SHALL add a Needs-you or For-you item, change the header count, light the lantern, make a sound or change
the tab count. Conflicts and failing checks belong to the agent. Where a pull request is already on the owner's list
as something to look at, its line SHALL read "Ready to merge" once that is true. The office SHALL NOT fix, update,
re-run, comment on, merge or message anything because of a status.

#### Scenario: Conflicts do not ask her
- **WHEN** a pull request shows "Needs an update from main" or "Checks failing"
- **THEN** the header count, the lantern, the sound and the tab count stay as they were, and nothing is added to her list

#### Scenario: Ready to merge on her list
- **WHEN** a pull request that is already on her list as something to look at becomes "Ready to merge"
- **THEN** its line there reads "Ready to merge" and the count does not change

#### Scenario: Ready to merge elsewhere
- **WHEN** a pull request that is not on her list becomes "Ready to merge"
- **THEN** only its row and Board card show the status, with no new item and no alert

### Requirement: A status is shown only when it can be trusted
The office SHALL show a status only from a fresh reading of GitHub. It SHALL show no status when GitHub is not
connected, when the last reading is old, or for a pull request in a repository the owner has not listed. It SHALL
NOT show "Checks failing" or "Ready to merge" when it is not allowed to read checks; it SHALL still show "Needs an
update from main" in that case. It SHALL NOT show "Ready to merge" unless it has read the checks and the pull request
state in the same reading.

#### Scenario: No GitHub token
- **WHEN** no GitHub read token is set up
- **THEN** no row shows a status, and rows look as they do today

#### Scenario: GitHub cannot be reached
- **WHEN** the office has failed to read GitHub three times in a row
- **THEN** every status goes away until a reading works, and none is guessed

#### Scenario: Rate limited
- **WHEN** GitHub asks the office to slow down
- **THEN** the office reads less often, keeps the last statuses while the reading is not old, and shows none once it is old

#### Scenario: Checks cannot be read
- **WHEN** the token lets the office read pull requests but not checks
- **THEN** "Needs an update from main" still shows, "Checks failing" and "Ready to merge" never show, and the Control tower's GitHub card says that checks cannot be read and how to allow it

#### Scenario: A pull request in another repository
- **WHEN** a thread's pull request is in a repository the owner has not listed
- **THEN** its row shows its badge and no status

#### Scenario: GitHub has not worked it out yet
- **WHEN** GitHub has not yet said whether a new or just-updated pull request merges cleanly
- **THEN** no status shows for it until a later reading says
