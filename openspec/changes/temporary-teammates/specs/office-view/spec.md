# Spec Delta

## ADDED Requirements

### Requirement: A role's people and queue at a glance
Each role that has extras or waiting threads SHALL show one summary of who works on it. It SHALL reuse the
Teammates view's count line style and the existing queue rows unchanged, and add only who is working on that role.
The exact sentence and its place are set by the prototype, on desktop and on the phone's one-card-per-teammate layout.
The Threads panel keeps its own layout from `name-the-ask-in-needs-you`.

#### Scenario: Three things sent to one role at once
- **WHEN** three UX designer threads start together while Amara has none
- **THEN** Amara takes the first, extras take the second and the third, and the role's summary says so

#### Scenario: More than the limit
- **WHEN** four extras already work and a fifth thread needs a builder while Leo has a thread
- **THEN** the thread shows in the existing queue row, with its project and wait

#### Scenario: Back to normal
- **WHEN** all extras of a role have left and no thread waits
- **THEN** the role shows no extras and no queue

### Requirement: The count line counts only extras who are seated
The Teammates view's count line SHALL keep its wording and count only extras currently seated. An extra who has
started leaving SHALL drop out of the count when the walk starts, while their row stays until they have gone.

#### Scenario: An extra is leaving
- **WHEN** one of four extras starts walking out
- **THEN** the count line says three extras, and the row stays until they are gone

### Requirement: Arrival and leaving are readable as text
The arrival and the leaving of an extra SHALL be readable as words, not only as movement: the chat line and, where
the card is open, its "Joined for" line. A screen reader SHALL hear the chat line. "Extra" SHALL be words, never
only a colour or a badge.

#### Scenario: A screen reader
- **WHEN** an extra joins while a screen reader is on
- **THEN** it reads the chat line that says who joined for which thread

### Requirement: The office never shows follow-ups it cannot see
The office SHALL NOT show a count of follow-up messages waiting inside a thread, because it cannot see them. The
queue it shows SHALL be made only of threads.

#### Scenario: A follow-up inside a busy thread
- **WHEN** the owner sends a follow-up message to a thread that is busy
- **THEN** the office shows no queue for it, and the thread keeps its person and its state
