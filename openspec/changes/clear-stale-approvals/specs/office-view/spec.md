# Spec Delta

## ADDED Requirements

### Requirement: Finished work moves to the Archive by itself
The office SHALL have an Archive, shown as a page of its own (a tab beside Board). Work SHALL move there without any tap when its pull request is merged
or closed, or when its thread is resolved or has ended. A merged pull request SHALL count as the owner's approval of
its step. Archived work SHALL NOT be counted as waiting for the owner.

#### Scenario: The owner merged the pull request
- **WHEN** the pull request of a finished step is merged
- **THEN** the step counts as approved, moves to the Archive and the header count goes down by one

#### Scenario: The pull request was closed without merging
- **WHEN** the pull request of a finished step is closed without being merged
- **THEN** the step moves to the Archive and is not counted as approved

#### Scenario: The thread ended
- **WHEN** a thread that asked something is resolved or ends
- **THEN** it moves to the Archive and leaves the count

#### Scenario: The office cannot tell
- **WHEN** the office has no pull request facts for a step that has a pull request
- **THEN** the row keeps only its link, shows no Approve button, and is not moved on a guess

### Requirement: A leftover ask moves to the Archive
An ask whose thread has sent no news for 4 hours SHALL move to the Archive, leave the header count, the lantern, the
tab number and the N key, and show how long ago it was asked. It SHALL stay listed there, never deleted.

#### Scenario: An ask ages
- **WHEN** a question has had no news from its thread for 4 hours
- **THEN** it moves to the Archive, says how long ago it was asked, and is not counted

#### Scenario: A recent ask stays
- **WHEN** a question has waited for 2 hours
- **THEN** it still shows at home as waiting

### Requirement: Archived work returns home when it starts again
When archived work sends news or asks something new, it SHALL leave the Archive at once and show at home in its real
state (in progress or waiting), even if its pull request was merged earlier.

#### Scenario: A merged thread starts again
- **WHEN** a thread in the Archive because its pull request was merged sends new work notes
- **THEN** it shows at home as in progress and is no longer in the Archive

#### Scenario: An archived thread asks again
- **WHEN** a thread in the Archive asks a new question
- **THEN** it shows at home as waiting and counts

### Requirement: The Archive is a page of its own
The Archive SHALL be a tab beside Board. The page SHALL say what it is ("Work that no longer needs you. It comes back
by itself if its thread speaks again."), list its items newest first under Today, Yesterday and Earlier, and show how
many it holds. The tab SHALL carry no number and no colour. Opening the page SHALL NOT change the header count.

#### Scenario: Look inside
- **WHEN** the owner opens the Archive tab
- **THEN** each item shows its title, its project, "Was:" what it was waiting for, why it is there and when it was archived

#### Scenario: Links only
- **WHEN** an archived item has a pull request or a thread address
- **THEN** its row links to them, and offers no Approve, Allow, Clear or Dismiss

#### Scenario: A long Archive
- **WHEN** more than 20 items are archived
- **THEN** the newest 20 show and the rest are behind one "Show N more" link, which adds the next 20

#### Scenario: Filters belong to the page
- **WHEN** the owner chooses a project or a reason (thread ended, no news for 4 hours, pull request merged, pull
  request closed) on the Archive page
- **THEN** the list and its count show only those items, and both filters start on All every time the page opens

#### Scenario: Nothing archived
- **WHEN** nothing is archived
- **THEN** the page says "Nothing archived. Work that no longer needs you will show here."

#### Scenario: Nothing matches
- **WHEN** the filters match no item
- **THEN** the page says "Nothing matches these filters" and offers "Show all"

#### Scenario: Chat agrees
- **WHEN** an ask is archived
- **THEN** Chat shows its old line as history, without the orange bar that marks a live ask

### Requirement: The left column links to the Archive without taking room
When something is archived, the last line of the Threads area SHALL be one quiet link, "Archive" with its count, that
opens the Archive page. The link SHALL sit inside the scrolling Threads area, SHALL add no height floor to the
fixed-height column and SHALL NOT be drawn when nothing is archived. The Archive SHALL NOT be a part of the column
that opens or folds.

#### Scenario: Link in the column
- **WHEN** four items are archived
- **THEN** the Threads area ends with "Archive 4", and opening it shows the Archive page

#### Scenario: Nothing archived
- **WHEN** nothing is archived
- **THEN** no link is drawn in the column

### Requirement: The header count only includes open items
The header count SHALL include only items that are still open: a live ask, a finished step whose pull request is
open or that has none, and a role-less thread that is still live. It SHALL NOT include archived items. The panel,
the header, the tab number, the lantern and the N key SHALL all read the same list.

#### Scenario: Count matches the panel
- **WHEN** the panel shows four waiting rows and two archived rows
- **THEN** the header and the tab number say 4

#### Scenario: Everything settled
- **WHEN** every waiting item is archived
- **THEN** the header shows no count and the lantern is off
