# Spec Delta

## ADDED Requirements

### Requirement: A thread in line that is working says so
A thread in line (no teammate of its role is free and no extra seat is open) SHALL show its own state, followed by
"· no desk yet": "Working · no desk yet" when its latest note says it is working, "Has an answer for you · no desk
yet" when it replied, and the ordinary quiet line ("No news for N min") plus "· no desk yet" when it went quiet. A
thread that asks the owner something SHALL be shown as Needs you, like any asking thread, with no desk note.

#### Scenario: Working with no desk
- **WHEN** a Spec writer thread is working and every Spec writer seat is taken
- **THEN** its row reads "Working · no desk yet", not "Waiting"

#### Scenario: Replied with no desk
- **WHEN** a thread in line has replied and is quiet
- **THEN** its row reads "Has an answer for you · no desk yet", in the quiet style, apart from "Working"

#### Scenario: Asking
- **WHEN** a thread in line asks the owner a question
- **THEN** it is shown as Needs you with no desk note

### Requirement: "Waiting" is only for a thread that has done no work yet
A row SHALL read "Waiting N min for a <role> · first in line" (or "Nth in line") only for a thread that has started
but done no work yet. Minutes and place in line SHALL NOT be shown for a thread that is working.

#### Scenario: Not started
- **WHEN** a thread has started but has done no work yet and no desk is free
- **THEN** its row reads "Waiting 3 min for a Spec writer · first in line"

#### Scenario: It starts working
- **WHEN** that thread then does work with no desk free
- **THEN** the row changes to "Working · no desk yet" and the minutes and place in line disappear

### Requirement: Every row in line carries a status, bar, role and project
A row in line SHALL show a status line, the stage bar of its stage, its role, its project and, only where the office
knows them, the cloud mark and the model. A part the office does not know SHALL be left out, never guessed. No
teammate name, no expected desk and no waiting estimate SHALL be shown.

#### Scenario: Cloud thread on a known model
- **WHEN** a cloud UX designer thread on Sonnet 5.5 works with no desk
- **THEN** its row shows "Working · no desk yet", the stage bar, "UX designer", "In the cloud" and "Sonnet 5.5"

#### Scenario: Model unknown
- **WHEN** a thread in line has not reported its model
- **THEN** the row shows no model and does not guess one

### Requirement: A row with no teammate looks unseated
A row in line SHALL show a dashed portrait with a small desk and the role name where a seated row shows the
teammate's portrait and name, and one quiet note: "It takes a seat when one frees up. Its work is not paused." The
portrait SHALL have the text name "No teammate seated yet" for screen readers. The state SHALL always be in words,
never in outline or colour alone.

#### Scenario: Seated row for comparison
- **WHEN** a thread has a desk
- **THEN** its row shows the teammate's portrait, name and role, and no desk note

### Requirement: A desk freeing up changes the row quietly
When a desk frees up for a thread in line, its row SHALL swap to the teammate's portrait, name and role with no
sound, no Chat line, no movement and no flash. Who gets the desk and in what order SHALL stay as the seating
requirements say.

#### Scenario: Desk arrives
- **WHEN** a teammate's thread ends and the first thread in line takes the desk
- **THEN** that row now shows the teammate and loses the desk note, and Chat gets no new line

### Requirement: The office view labels threads without a desk
When one or more threads work without a desk, the office view SHALL show a small label in a lower corner of the
room, "N working, no desk yet". The label SHALL NOT be animated, no character SHALL be added to the room, and the
limit on extras SHALL NOT change. Clicking it SHALL open the Threads panel on that row.

#### Scenario: The label opens the panel
- **WHEN** the owner clicks "1 working, no desk yet"
- **THEN** the Threads panel opens on that thread's row

### Requirement: The label and header count the right threads
The label SHALL count only threads that are working or have replied, never threads that have done no work yet. The
Threads panel header SHALL count threads working and threads waiting separately.

#### Scenario: One thread without a desk
- **WHEN** five desks are taken and one more thread is working
- **THEN** the room shows "1 working, no desk yet" and still only five characters

#### Scenario: Nobody without a desk
- **WHEN** every working thread has a desk
- **THEN** no label is shown

#### Scenario: Header counts
- **WHEN** three threads work and one has not started working yet
- **THEN** the header says "3 working · 1 waiting"

### Requirement: A missing title or role is yellow, dashed and marked
A row carrying the warning from the missing-title requirement ("Needs fixing: no title", "Needs fixing: no role" or
"Needs fixing: no title and no role") SHALL have a yellow background, a dashed edge and a triangle mark in front of
the warning, in light and dark looks. The warning SHALL NOT be shown with orange, which means waiting on the owner.
The rest of the row (status, stage bar, project) SHALL stay as for any row.

#### Scenario: Role missing in line
- **WHEN** a thread in line has a title but no role
- **THEN** its row shows the title, "Working · no desk yet" and, where the role name would be, the triangle and
  "Needs fixing: no role", on a yellow dashed row

#### Scenario: Title and role missing
- **WHEN** a thread reports neither
- **THEN** the row shows "Needs fixing: no title and no role" and nothing else added for it
