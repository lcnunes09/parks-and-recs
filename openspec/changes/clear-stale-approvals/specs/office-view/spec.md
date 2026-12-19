# Spec Delta

## ADDED Requirements

### Requirement: An item stops needing the owner when it is settled
The office SHALL stop counting an item as waiting for the owner as soon as any of these is true: its pull request is
merged or closed; its thread is resolved or has ended; its thread has sent a newer note that shows it moved on;
or the owner cleared it. A merged pull request SHALL count as the owner's approval of its step.

#### Scenario: The owner merged the pull request
- **WHEN** the pull request of a finished step is merged
- **THEN** the step no longer waits for the owner and the header count goes down by one

#### Scenario: The pull request was closed without merging
- **WHEN** the pull request of a finished step is closed without being merged
- **THEN** the step no longer waits for approval, and it is not counted as approved

#### Scenario: The thread ended
- **WHEN** a thread that asked something is resolved or ends
- **THEN** its ask leaves the panel's waiting rows and the count

#### Scenario: Answered somewhere else
- **WHEN** the owner answers an ask in the Claude app, and the thread then sends its next note
- **THEN** the ask no longer shows as waiting, wherever it was answered

#### Scenario: The office cannot tell
- **WHEN** the office has no pull request facts for a step that has a pull request
- **THEN** the row keeps only its link, shows no Approve button, and does not claim the step waits

### Requirement: An ask nobody has touched becomes old
An ask whose thread has sent no news for 4 hours SHALL be shown as old: it leaves the header count, the lantern, the
tab number and the N key, and appears in an "Old" group of the Threads panel with how long ago it was asked. It
SHALL NOT disappear on its own. A new note from the same thread SHALL bring it back as a normal row.

#### Scenario: An ask ages
- **WHEN** a question has had no news from its thread for 4 hours
- **THEN** it shows in the Old group, says how long ago it was asked, and is not in the count

#### Scenario: The thread speaks again
- **WHEN** a thread shown in the Old group sends a new note
- **THEN** its row returns to its normal place and state

#### Scenario: An old ask is never silent
- **WHEN** the office has items in the Old group
- **THEN** the panel shows how many, so nothing is hidden without the owner being able to see it

### Requirement: The owner can clear leftover items
The Threads panel SHALL offer "Clear old", which clears every item in the Old group at once, and a Dismiss on each
old row. A cleared item SHALL stay hidden after a restart and on the owner's other computers. A new ask from the
same thread after it was cleared SHALL show as a normal row.

#### Scenario: Clear everything old
- **WHEN** the owner taps Clear old with three items in the Old group
- **THEN** the Old group empties and the three do not come back after a restart

#### Scenario: Dismiss one
- **WHEN** the owner dismisses one old row
- **THEN** only that row leaves the Old group

#### Scenario: A cleared thread asks again
- **WHEN** a thread whose old ask was cleared asks something new
- **THEN** the new ask shows as waiting and counts

### Requirement: The header count only includes open items
The header count of items that need the owner SHALL include only items that are still open: a live ask, a finished
step whose pull request is open or that has none, and a role-less thread that is still live. It SHALL NOT include
old items, settled items or cleared items. The panel, the header, the tab number, the lantern and the N key SHALL
all read the same list.

#### Scenario: Count matches the panel
- **WHEN** the panel shows four waiting rows and two old rows
- **THEN** the header says 4, and the tab number says 4

#### Scenario: Everything settled
- **WHEN** every waiting item is merged, ended, old or cleared
- **THEN** the header shows no count and the lantern is off
