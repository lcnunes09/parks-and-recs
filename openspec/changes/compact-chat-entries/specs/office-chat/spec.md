# Spec Delta

## ADDED Requirements

### Requirement: A Chat entry puts each fact in a set place
A Chat entry SHALL show, in this order and in one flow: the teammate's picture, their name, a cloud icon when
the teammate works in the cloud, the words, the project tag when there is one, and the time. The time SHALL
always be shown. The entry SHALL NOT add or drop any fact: only where each one sits changes.

#### Scenario: A short update from the cloud
- **WHEN** a teammate working in the cloud says "Started" and the name, icon, word, project tag and time fit on one line
- **THEN** the entry takes one line

#### Scenario: Not enough room
- **WHEN** the name, words, project tag and time do not fit on one line
- **THEN** the project tag and the time continue on a second line, and nothing is squeezed into a narrow strip

### Requirement: The cloud marker is an icon with a name
A Chat entry SHALL mark a teammate working in the cloud with a small cloud icon right after the name. The icon
SHALL have the text name "In the cloud", shown on hover and read aloud by screen readers, and SHALL NOT appear
for a teammate the office does not know to be in the cloud.

#### Scenario: A teammate on this computer
- **WHEN** a teammate working on this computer says "Started"
- **THEN** the entry shows no cloud icon

#### Scenario: Telling a cloud teammate by the icon
- **WHEN** you hover or tap the cloud icon, or a screen reader reads it
- **THEN** it says "In the cloud"

### Requirement: The project tag never breaks in two
The project tag in a Chat entry SHALL stay whole. When it does not fit on the line it SHALL move, whole, to the
next line. A project name wider than the whole line SHALL be cut with an ellipsis, and its full name SHALL stay
available on hover and to screen readers.

#### Scenario: A long project name near the end of a line
- **WHEN** the words leave too little room on the line for the tag "parks-and-recs"
- **THEN** the tag moves whole to the next line and is never split into "parks-and-" and "recs"

#### Scenario: A project name wider than the line
- **WHEN** a project's name is wider than the whole line
- **THEN** the tag is cut with an ellipsis, and hovering it, or a screen reader, gives the full name

### Requirement: Waiting lines and café talk keep their look in the new layout
A line about a thread that still waits on you SHALL keep its orange bar in the new layout. Café talk SHALL stay a
soft speech bubble with no project tag, and SHALL still show its time.

#### Scenario: Waiting line
- **WHEN** a thread waits on you and its line is shown
- **THEN** the line keeps its orange bar and the same facts in the same places as any other line

#### Scenario: Café talk
- **WHEN** a free teammate says something at the café
- **THEN** the words are a soft bubble after the name, with the time and no project tag
