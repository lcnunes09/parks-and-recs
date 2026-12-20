# Spec Delta

## ADDED Requirements

### Requirement: A pull request's row says quietly when it needs an update, fails or runs its checks, or is ready to merge
A thread row with a pull request, and that pull request's entry on Board, SHALL show one quiet status chip right
after the badge while the pull request is open and not a draft: "Needs an update from main" (conflicts), "Checks
failing", "Checks running" or "Ready to merge" (checks passed, no conflicts), the first that applies. Both places SHALL use the same
words and look, with no check names or reasons. Otherwise no status shows, and a draft has no "draft" word.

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
- **WHEN** an open pull request without conflicts or failed checks has a check still queued or in progress
- **THEN** its row and its Board card show "Checks running"

#### Scenario: A draft
- **WHEN** a pull request is a draft
- **THEN** no status shows, even if it has merge conflicts

#### Scenario: Several rows, one pull request
- **WHEN** more than one row carries the same pull request badge
- **THEN** each of those rows shows the same status

### Requirement: The badge and the status share a pull request line under the title
A thread row SHALL show the pull request badge and its chip together on a "pull request line" under the title, with
the Thread link alone at the top right. Board SHALL show the same line under the thread's title in "Doing now" (a
card on a phone), so Board gains the badge as well as the status. The line is there whether or not a status shows,
so a status coming or going does not change the row's height.

#### Scenario: A row with a pull request
- **WHEN** a thread has an open pull request
- **THEN** its row shows the badge on its own line directly below the title, the chip right after it when one applies, and the Thread link alone at the top right

#### Scenario: A row without a pull request
- **WHEN** a thread has no pull request
- **THEN** its row has no pull request line

#### Scenario: Board
- **WHEN** a teammate's thread has an open pull request
- **THEN** Board shows the badge on its own line directly below the thread's title in "Doing now", with the status right after it, on desktop and on a phone, with the same words as the row

#### Scenario: The status changes
- **WHEN** a status appears, changes or goes away
- **THEN** it swaps in place with no animation, and neither the row's height nor the other rows move

#### Scenario: A narrow screen
- **WHEN** the line is too narrow for the badge and the chip together
- **THEN** the chip wraps under the badge, its words are never shortened or cut off, and nothing scrolls sideways

### Requirement: The status is quiet information that opens nothing
The chip SHALL be plain information: it opens nothing, is not reachable by keyboard and has no hover text; the
badge beside it keeps opening the pull request. Each status SHALL have its own icon, words and calm tint, never the
orange of something waiting on the owner, readable in light and dark. A screen reader SHALL read the line as one
phrase, for example "PR 243, Ready to merge", and SHALL NOT announce a change.

#### Scenario: Tapping the chip
- **WHEN** the owner taps or clicks the chip
- **THEN** nothing opens or changes

#### Scenario: Four looks, each with its own icon
- **WHEN** the four statuses are shown
- **THEN** each has its own icon and words in its own calm tint, none of them orange, and each stays readable in light and dark

#### Scenario: Checks running looks undecided
- **WHEN** "Checks running" is shown
- **THEN** it is slate with a dashed edge and a still clock icon, so it reads differently from the decided statuses, and nothing on it moves

#### Scenario: A screen reader
- **WHEN** a screen reader reaches a row's pull request line
- **THEN** it reads the badge and the status as one phrase, and a later change of status is not announced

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

#### Scenario: Checks finish
- **WHEN** a pull request that showed "Checks running" has all checks passed at the next reading
- **THEN** its row shows "Ready to merge", swapped in place

#### Scenario: A check fails while others run
- **WHEN** a pull request has one failed check and others still running
- **THEN** its row shows "Checks failing"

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
- **WHEN** a pull request shows "Needs an update from main", "Checks failing" or "Checks running"
- **THEN** the header count, the lantern, the sound and the tab count stay as they were, and nothing is added to her list

#### Scenario: Ready to merge on her list
- **WHEN** a pull request that is already on her list as something to look at becomes "Ready to merge"
- **THEN** its line there reads "Ready to merge", the chip is not repeated on that row, and the count does not change

#### Scenario: Conflicts or failing checks on a row that is on her list
- **WHEN** a pull request that is already on her list as something to look at has merge conflicts or failing checks
- **THEN** its line stays as it is and its row shows the chip, since the line says nothing about that

#### Scenario: Checks running on a row that is on her list
- **WHEN** a pull request that is already on her list as something to look at has checks running
- **THEN** its line still reads "Look at this pull request", its row also shows "Checks running", and the count does not change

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
- **THEN** every status goes away at once until a reading works, and none is guessed, dimmed or kept as the last known

#### Scenario: Rate limited
- **WHEN** GitHub asks the office to slow down
- **THEN** the office reads less often, keeps the last statuses while the reading is not old, and shows none once it is old

#### Scenario: Checks cannot be read
- **WHEN** the token lets the office read pull requests but not checks
- **THEN** "Needs an update from main" still shows, "Checks running", "Checks failing" and "Ready to merge" never show, and the Control tower's "Pull requests on GitHub" card shows one quiet dashed slate note, never in Needs you, that names the repositories where checks cannot be read, says that only "Needs an update from main" can show there, and says how to allow it

#### Scenario: A row without a status when checks cannot be read
- **WHEN** checks cannot be read for a pull request's repository and it has no conflicts
- **THEN** its row shows no status, and the Control tower note is what tells the owner that no status does not mean the checks are fine

#### Scenario: A pull request in another repository
- **WHEN** a thread's pull request is in a repository the owner has not listed
- **THEN** its row shows its badge and no status

#### Scenario: Archived work
- **WHEN** a pull request has been merged or closed and its work is in the Archive
- **THEN** the Archive shows its badge and no status

#### Scenario: GitHub has not worked it out yet
- **WHEN** GitHub has not yet said whether a new or just-updated pull request merges cleanly
- **THEN** no status shows for it until a later reading says

### Requirement: "Checks running" says only what GitHub has reported
"Checks running" SHALL show only for an open pull request that is not a draft, with no conflict and no failed
check, when GitHub lists at least one check as queued or in progress. It SHALL never say how many checks are done or
left. Its look is calm: not orange, not a button, no sound, no Chat line, never counted in Needs you.

#### Scenario: No checks at all
- **WHEN** a repository has no checks, or a pull request skipped them
- **THEN** no "Checks running" shows

#### Scenario: Checks not registered yet
- **WHEN** GitHub lists no checks yet for a just-updated pull request
- **THEN** no "Checks running" shows until a check appears

#### Scenario: No count
- **WHEN** some checks have finished and others are still running
- **THEN** the chip reads only "Checks running", with no "N of M"

#### Scenario: Conflicts come first
- **WHEN** a pull request has merge conflicts and checks running
- **THEN** only "Needs an update from main" shows

#### Scenario: A draft
- **WHEN** a draft pull request has checks running
- **THEN** no status shows

### Requirement: "Checks running" shows how old its reading is only when it is behind
When the last reading of a pull request is more than 5 minutes old, "Checks running" SHALL add a quiet "· read N min
ago" in the same line. A normal reading adds nothing. Once the reading counts as old under the existing rule, the
chip goes with every other status.

#### Scenario: A recent reading
- **WHEN** the last reading is under 5 minutes old
- **THEN** the chip reads only "Checks running"

#### Scenario: The office is behind
- **WHEN** the last reading is 7 minutes old and still counts as fresh
- **THEN** the chip reads "Checks running · read 7 min ago"

#### Scenario: A reading that is too old
- **WHEN** the reading counts as old under the existing rule
- **THEN** no chip shows
