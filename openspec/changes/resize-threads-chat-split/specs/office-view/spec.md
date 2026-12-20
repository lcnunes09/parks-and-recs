# Spec Delta

## ADDED Requirements

### Requirement: Threads and Chat start at a 60 to 40 split
Threads SHALL start at 60% of the room under the column's header and above the Free row, and the open lower part
SHALL take the other 40%. This replaces the earlier rule that Threads takes up to 45% of the column and more when
rows wait on you. Rows or Chat lines arriving SHALL NOT change the split, and extra rows SHALL scroll inside their
part.

#### Scenario: First visit
- **WHEN** the office opens on a computer where the split was never changed
- **THEN** Threads takes 60% of that room and Chat takes 40%

#### Scenario: A thread starts waiting on you
- **WHEN** a thread starts waiting on you and its row does not fit
- **THEN** the split does not move and the Threads panel scrolls, with the waiting rows at the top

### Requirement: A handle moves the boundary
A handle SHALL sit on the lower edge of the Threads part. Dragging it up or down SHALL move the boundary, and the
open lower part (Chat or Free) SHALL take the difference at the same moment. Mouse, pen and touch SHALL work the
same. Pressing Escape during a drag SHALL put the boundary back where it was when the drag began.

#### Scenario: Dragging down
- **WHEN** you drag the handle down by 40 pixels
- **THEN** Threads is 40 pixels taller and the open lower part is 40 pixels shorter

#### Scenario: Cancelling a drag
- **WHEN** you press Escape in the middle of a drag
- **THEN** the boundary returns to where it was before the drag

### Requirement: The smallest sizes limit the handle
Threads SHALL NOT become smaller than 110 pixels. Open Chat SHALL NOT become smaller than 170 pixels and the open
Free list SHALL NOT become smaller than 100 pixels. The handle SHALL stop at those limits and say so in words. When
the window is too short for both smallest sizes, the handle SHALL be hidden and the smallest sizes decide.

#### Scenario: Dragging past Chat's limit
- **WHEN** you drag the handle down until Chat is 170 pixels tall and keep dragging
- **THEN** the boundary stops there and the handle says that Chat is at its smallest

#### Scenario: A very short window
- **WHEN** the window is too short to give Threads 110 pixels and Chat 170 pixels
- **THEN** there is no handle and the column follows its smallest sizes

### Requirement: Free and Chat share one handle
The handle SHALL move the boundary between Threads and whichever of Free and Chat is open. Folding or opening Free
or Chat SHALL keep the share Threads has and SHALL NOT reset it.

#### Scenario: Switching to Free
- **WHEN** you set Threads to 70% and then open Free in place of Chat
- **THEN** Threads keeps 70% and the open Free list takes the rest

### Requirement: The handle works from the keyboard
The handle SHALL be reachable with the Tab key and named "Resize Threads and Chat", and SHALL tell screen readers
its value in percent. Up and Down SHALL move it by 16 pixels, Shift with them by 64 pixels, Home SHALL make Threads
as small as allowed, End SHALL make it as large as allowed, and Enter SHALL reset it. Each new value SHALL be
announced.

#### Scenario: Arrow key
- **WHEN** the handle has focus and you press the Down arrow
- **THEN** Threads grows by 16 pixels and the new percentage is announced

#### Scenario: Jumping to a limit
- **WHEN** the handle has focus and you press End
- **THEN** Threads takes the most room it is allowed and Chat is at its smallest

### Requirement: Reset returns to 60 to 40
Double-clicking, double-tapping or pressing Enter on the handle SHALL return the split to 60 / 40 and SHALL clear
the saved split. No separate reset button SHALL be added.

#### Scenario: Double-click
- **WHEN** you moved the handle and then double-click it
- **THEN** the split returns to 60 / 40 and the next visit starts at 60 / 40

### Requirement: The split is remembered on this computer
The split SHALL be saved on this computer as a percentage and restored when the office next opens. A percentage
keeps its proportions when the window gets taller or shorter, and the smallest sizes still win. A saved value that
cannot be read or is outside the allowed range SHALL be ignored and 60 / 40 used. The split SHALL NOT be shared
with other computers.

#### Scenario: Next visit
- **WHEN** you set Threads to 70%, close the office and open it again
- **THEN** Threads starts at 70% of the room

#### Scenario: A damaged saved value
- **WHEN** the saved split is not a number, or is 3% or 400%
- **THEN** the office starts at 60 / 40 and does not trust the saved value

#### Scenario: A taller window
- **WHEN** you make the window taller after setting Threads to 70%
- **THEN** Threads is still 70% of the larger room, within the smallest sizes

### Requirement: The handle is easy to find and to hit
The handle SHALL always be visible, not only on hover, in the light and dark looks. It SHALL show a clear focus
ring, and while it is dragged, focused or at a limit it SHALL show a short readout of the split in words. On a
phone the handle row SHALL be 44 pixels tall and only that row SHALL take the touch, so the rest of the column
scrolls as usual.

#### Scenario: Phone
- **WHEN** you open the office on a phone
- **THEN** the handle row is 44 pixels tall and dragging it moves the boundary while scrolling elsewhere still scrolls

#### Scenario: Both looks
- **WHEN** the office is in the dark look
- **THEN** the handle is visible and every behaviour above is unchanged
