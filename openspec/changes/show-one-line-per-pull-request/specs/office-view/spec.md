# Spec Delta

## ADDED Requirements

### Requirement: A thread's open pull requests each get a line
A row, and a teammate's "Doing now" entry on Board, SHALL show one line under the title for each open pull request of
the thread, newest first. Each line SHALL carry its own badge and its own status chip, by the same rules and words as
a single pull request. A thread with one pull request SHALL look as it does today.

#### Scenario: One pull request
- **WHEN** a thread has one open pull request
- **THEN** its row looks exactly as it does without this change

#### Scenario: Two open
- **WHEN** a thread has open pull requests 246 and 247
- **THEN** its row shows PR 247 first and PR 246 below it, each with its own status

#### Scenario: Board
- **WHEN** a teammate's thread has two open pull requests
- **THEN** Board shows the same lines in the same order under the thread's title, on desktop and on a phone

#### Scenario: Unknown state
- **WHEN** an open pull request is in a repository the office does not read
- **THEN** its line shows a plain badge with no status, and counts as open

### Requirement: Ended pull requests fold into one quiet line
Merged and closed pull requests SHALL NOT show a status. They SHALL fold into one muted line such as "1 merged" or
"2 merged · 1 closed", shown after the open lines. Tapping it SHALL open the ended ones in place as small muted lines
with a word for each ("merged" or "closed"); tapping it again closes them.

#### Scenario: Spec merged, build open
- **WHEN** a thread has one merged and one open pull request
- **THEN** its row shows the open line and a quiet "1 merged" line after it

#### Scenario: Opening the folded line
- **WHEN** the owner taps "1 merged"
- **THEN** that pull request appears in place as a muted line saying "merged", and no other row moves

#### Scenario: Merged and closed together
- **WHEN** a thread has two merged pull requests and one closed
- **THEN** the folded line reads "2 merged · 1 closed"

#### Scenario: All ended
- **WHEN** every pull request of a thread has ended
- **THEN** its row shows no open line, only the folded line, and the work is settled as before

### Requirement: A row never shows more than three lines under its title
A row and a Board entry SHALL show at most 3 lines under the title, open pull requests first. When more would be
shown, the last line SHALL be a tail line that counts the rest, such as "+2 more open · 1 merged". Tapping it SHALL
open every pull request in place, and only that row grows, staying in view.

#### Scenario: Fits
- **WHEN** a thread has two open and one merged pull request
- **THEN** its row shows two open lines and a "1 merged" line

#### Scenario: Over the cap
- **WHEN** a thread has four open and two merged pull requests
- **THEN** its row shows two open lines and a tail line "+2 more open · 2 merged"

#### Scenario: Opening the tail line
- **WHEN** the owner taps the tail line
- **THEN** that row lists every pull request in place and scrolls into view if it grew out of it

#### Scenario: A screen reader
- **WHEN** a screen reader reaches a tail line
- **THEN** it reads a button named in full, such as "Show 2 more open and 1 merged pull requests"

### Requirement: The panel does not grow for tall rows
The Threads part and the Board SHALL keep their height when rows gain lines. The Threads part SHALL scroll inside its
box, a row scrolling whole and never cut inside its card, and the owner SHALL be able to give it more room with the
existing split handle. At the smallest sizes the three-line cap SHALL keep one row from filling the Threads part.

#### Scenario: Three lines
- **WHEN** a row gains lines
- **THEN** the split does not move, the Threads part scrolls sooner, and the fade at its bottom shows there is more

#### Scenario: Smallest sizes
- **WHEN** Threads and Chat are at their smallest heights
- **THEN** one row with the most lines still leaves other rows reachable by scrolling

### Requirement: Each line opens its own pull request and one link opens the thread
A row SHALL have one Thread link, alone at the top right, which opens the thread and never a pull request. Each
badge SHALL open its own pull request, and nothing else on the row SHALL open one. A screen reader SHALL read each
line as one phrase with its number and status, such as "PR 412, Checks failing".

#### Scenario: Two lines
- **WHEN** the owner taps the badge of the second line
- **THEN** that pull request opens, and the Thread link still opens the thread

#### Scenario: Targets
- **WHEN** a row is shown on a phone
- **THEN** every line is at least 24 pixels tall with space between lines, so each can be tapped on its own

#### Scenario: No movement
- **WHEN** a line appears, folds or changes
- **THEN** nothing animates and nothing moves under the owner's finger

### Requirement: The repository name shows only when a row spans repositories
A line SHALL show its repository name after the number only when the pull requests on that row are in more than one
repository. Words SHALL never be cut; on a narrow column a chip may wrap under its badge.

#### Scenario: One repository
- **WHEN** all of a row's pull requests are in one repository
- **THEN** no line shows a repository name

#### Scenario: Two repositories
- **WHEN** a row has one pull request in "relay" and one in "parks-and-recs"
- **THEN** each line shows its repository name after its number

### Requirement: The stage track follows the newest open pull request
When a thread's note tied its pull request to a step, the stage track SHALL treat the step of the newest open pull
request as the current one and a step whose pull request merged as done. It SHALL never move back: a fix pull
request opened after the build merged sits under the step already current. When no step was named, the track SHALL
read the thread's own stage as today. The track SHALL never read a status chip.

#### Scenario: Spec merged, build open
- **WHEN** a thread's spec pull request is merged and its build pull request is open
- **THEN** the track shows the spec step done and the build step current

#### Scenario: A fix after the build
- **WHEN** the build pull request merged and a fix pull request is open
- **THEN** the track does not go back, and the fix line sits under the step that is already current

#### Scenario: No step named
- **WHEN** a thread's note named no step
- **THEN** the track reads the thread's own stage as it does today

#### Scenario: A failing check
- **WHEN** an open pull request shows "Checks failing"
- **THEN** the track does not change because of it

### Requirement: A row settles only when all its pull requests have ended
A row SHALL be settled and moved to the Archive because of its pull requests only when every pull request the office
knows for it has merged or closed. While one is open, the row SHALL stay where it is and keep its seat.

#### Scenario: One open left
- **WHEN** a thread's build pull request merges while its fix pull request is open
- **THEN** the row is not archived

#### Scenario: All ended
- **WHEN** the last open pull request of a thread merges
- **THEN** the row settles as before
