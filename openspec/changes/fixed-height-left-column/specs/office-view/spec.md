# Spec Delta

## ADDED Requirements

### Requirement: The left column is one box with the height of the window
The left column SHALL fill the window from its top edge to its bottom edge and SHALL NOT change height because of
its content. Its parts SHALL scroll inside it, so the column does not scroll. Only when the window is too short to
hold the smallest size of every part, about 420 pixels, MAY the column itself scroll.

#### Scenario: Many threads
- **WHEN** twelve threads are running and the window is 600 pixels tall
- **THEN** the column is exactly as tall as the window and the Threads panel scrolls inside it

#### Scenario: Window resized
- **WHEN** you make the window taller
- **THEN** the column grows with it and the open part takes the extra height

### Requirement: Free and Chat take turns
Under the Threads panel, exactly one of Free and Chat SHALL be open. The open one SHALL take all the height the
Threads panel does not need. The other SHALL be one row, at least 44 pixels tall. Tapping the folded row SHALL
open it and fold the other. Both SHALL NOT be open at once and both SHALL NOT be folded at once. Nothing but your
tap SHALL open or fold either: a thread starting to wait on you, or a message arriving, changes neither.

#### Scenario: Opening Free
- **WHEN** Chat is open and you tap the Free row
- **THEN** the free list opens, Chat folds to one row, and the column stays the same height

#### Scenario: Opening Chat again
- **WHEN** the free list is open and you tap the Chat row, or the header of the free list
- **THEN** Chat opens and the free list folds to one row

#### Scenario: Something starts waiting on you
- **WHEN** a thread starts waiting on you while Free is open
- **THEN** Free stays open and the Threads panel makes room for the waiting row as the next requirement says

### Requirement: Free starts folded as one row
When the office opens, Free SHALL be folded and Chat open. The folded Free row SHALL show the number of free
teammates, up to five of their portraits and a "+N" for the rest. Hovering a portrait SHALL show the name. Tapping
anywhere on the row SHALL open the list, which shows one row per free teammate with portrait, name and role and
scrolls inside itself when it is long. The choice SHALL NOT be remembered between visits.

#### Scenario: Seven free
- **WHEN** seven teammates are free and the office opens
- **THEN** the row reads "7 free" with five portraits and "+2", and Chat is open

#### Scenario: Nobody is free
- **WHEN** no teammate is free
- **THEN** the row reads "0 free" with no portraits and opening it shows an empty list with a calm line

#### Scenario: Reopening the office
- **WHEN** you left Free open, closed the office and opened it again
- **THEN** Free is folded and Chat is open

### Requirement: Folded Chat is one row with a count
Folded Chat SHALL be one row showing the newest line and a count of the lines that arrived while it was folded.
Opening Chat SHALL clear the count and show the log following the newest line. This is the same on every screen
size.

#### Scenario: Lines arrive while folded
- **WHEN** Chat is folded and three lines arrive
- **THEN** the row shows the newest line and "3 new", and opening Chat shows the log with no count

### Requirement: The Threads panel takes what it needs, up to a share
The Threads panel SHALL take the height its rows need, up to 45% of the column. While threads wait on you it SHALL
take the height their rows need if that is more, and those rows SHALL be listed first. This replaces "grows to fit
every waiting thread with no cap, and the rest of the column scrolls".

#### Scenario: Nothing waits
- **WHEN** four threads are working, none waits on you, and the window is 600 pixels tall
- **THEN** the Threads panel is no taller than 45% of the column and the open part takes the rest

#### Scenario: One waits on you
- **WHEN** one thread waits on you and its row is taller than 45% of the column
- **THEN** the whole row is visible and the open part takes what is left, never below its smallest size

### Requirement: The parts below Threads keep a smallest size
The Threads panel SHALL be held back only by the smallest sizes of the parts below it: open Chat SHALL keep its
header, filters and the newest two messages, and open Free SHALL keep its header and two rows. Beyond that the
Threads panel SHALL scroll inside itself with the waiting rows at the top.

#### Scenario: Four wait on you in a short window
- **WHEN** four threads wait on you and the window is 480 pixels tall
- **THEN** Chat keeps its header, filters and two messages, and the Threads panel scrolls inside itself with the
  waiting rows at the top

### Requirement: The same layout on a phone and in both looks
On a phone the column SHALL follow the same rules: both rows are at least 44 pixels tall, the Threads panel keeps
threads that wait on you open and folds the others under one summary line, and Free starts folded. The layout
SHALL be the same in the light and dark looks.

#### Scenario: Phone
- **WHEN** you open the office on a phone with one thread waiting and three working
- **THEN** the waiting thread is open, the three fold under one summary line, and the Free and Chat rows sit below it

#### Scenario: Dark look
- **WHEN** the office is in the dark look
- **THEN** every size and behaviour above is unchanged
