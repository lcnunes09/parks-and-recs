# Spec Delta

## ADDED Requirements

### Requirement: An extra teammate has a personality
Every extra teammate SHALL have a name, a look and a short trait, chosen by the office from the thread's own
identity, so the same thread gets the same extra on every computer. The trait SHALL colour how the extra talks and
SHALL NOT change what they do.

#### Scenario: The same thread, the same person
- **WHEN** the same thread is seated on two computers that receive the same notes
- **THEN** both show an extra with the same name, look and trait

#### Scenario: Names stay unique
- **WHEN** two extras work at once
- **THEN** they have different names, and neither has the name of a main teammate or a permanent hire

### Requirement: An extra follows the same role rules as the role's main person
An extra SHALL do the job of the role they cover under the same rules as the role's main person: the same
sign-off rules, the same model rule and the same job desk items. An extra SHALL NOT be able to do more, or less,
than the main person.

#### Scenario: A second UX designer
- **WHEN** an extra UX designer is seated because Amara is busy
- **THEN** their card shows the UX designer role, Amara's sign-off rules and her model, with their own name and look

### Requirement: An extra shows what they joined for
An extra's card SHALL show one line, "Joined for <thread title>", where the card already names the thread, and
SHALL NOT add a second thread line. The line SHALL stay the same until the extra leaves or takes the next thread of the same role. When the title is empty it
SHALL read "Joined for Untitled session". The chat SHALL also say when they arrive. Where the line sits on the card
is decided by the prototype.

#### Scenario: Joining
- **WHEN** a second Builder thread starts while Leo has a thread
- **THEN** an extra builder arrives, their card shows "Joined for" and the thread's title once, and the chat has a line saying so

#### Scenario: A thread with no title
- **WHEN** an extra joins for a thread with no title
- **THEN** their card reads "Joined for Untitled session"

### Requirement: An extra leaves when their thread is done
An extra SHALL leave the office when their thread ends, or after 30 minutes without news from it. A thread that is
waiting for the owner SHALL keep its extra, however long it waits. When an extra leaves, the office SHALL go back to
only its regular team and the extras still working.

#### Scenario: The thread ends
- **WHEN** the thread an extra builder joined for ends
- **THEN** the extra says they are finished, leaves, and the Teammates view no longer lists them

#### Scenario: A quiet thread
- **WHEN** the thread has sent no news for 30 minutes
- **THEN** the extra leaves as if the thread had ended

#### Scenario: A thread waiting for the owner
- **WHEN** the thread has waited for the owner's answer for two hours
- **THEN** the extra is still there, and still shown as waiting for the owner

#### Scenario: Back to the original team
- **WHEN** the last extra of a role leaves
- **THEN** that role has only its regular teammate again

### Requirement: An extra stays on for the next thread of the same role
When an extra's thread ends and another thread is waiting for the same role, the extra SHALL take it and stay, with
no leaving and no new arrival. The card's one "Joined for" line SHALL then name the new thread. When the next
thread in line needs another role, the extra SHALL leave and a new extra of that role SHALL join at once.

#### Scenario: Same role next in line
- **WHEN** an extra builder's thread ends and a Builder thread is first in line
- **THEN** the same extra takes it, and their card names the new thread

#### Scenario: Another role next in line
- **WHEN** an extra builder's thread ends and only a Reviewer thread is waiting
- **THEN** the extra leaves, and a new extra reviewer joins while the first walks out

### Requirement: An extra's tokens are added to their role
When an extra leaves, the work tokens they used that day SHALL be added to the role's total for the day.

#### Scenario: Leaving with tokens
- **WHEN** an extra who used tokens leaves
- **THEN** the role's total for the day still includes them

### Requirement: The same extra comes back for the same thread
When a thread whose extra left after quiet time sends news again, the office SHALL seat the same extra again, with
the same name, look and trait, if a seat is free. A thread that ended and starts again is a new thread and gets a
new extra.

#### Scenario: A quiet thread wakes up
- **WHEN** an extra's thread goes quiet, the extra leaves, and the thread sends news ten minutes later
- **THEN** the same extra returns and the chat says they are back for that thread

#### Scenario: Their seat was taken
- **WHEN** the thread returns and all extra seats are taken
- **THEN** it waits in line like any new thread, and the queue says so

### Requirement: Temporary teammates and permanent hires never overlap
Extras SHALL be temporary people for work roles, with their own limit. Agents the owner asked Claude to create
and approved on a card SHALL be permanent hires with their own cap, never seated by role, and never made to leave when
a thread ends. The two SHALL NOT share a limit, a name or a card.

#### Scenario: A permanent hire and four extras
- **WHEN** a permanent hire is in the office and four extras work
- **THEN** the extras limit counts four, and the permanent hire is not counted

#### Scenario: A thread ends
- **WHEN** a thread ends while a permanent hire is in the office
- **THEN** only the extras whose threads ended leave

### Requirement: An extra always shows the role they cover
An extra SHALL be shown with their own name and the role they cover, worded "Extra <role>" (for example "Extra
Builder"), on every screen where they appear, the chat included. One place SHALL decide that wording, their name
and their face, so no screen can disagree with another.

#### Scenario: The card
- **WHEN** an extra spec writer named Nova is working
- **THEN** their card shows Nova with "Extra Spec writer", arranged like any teammate's name and role

#### Scenario: The joined line
- **WHEN** Nova joins for a thread
- **THEN** the chat and the card say that Nova, an extra spec writer, joined for that thread

#### Scenario: The roster and the queue
- **WHEN** the Teammates view lists Nova, and a queue row names the thread she took
- **THEN** both show "Extra Spec writer" next to her name

#### Scenario: The chat after an extra has left
- **WHEN** an extra builder has said a line in the chat and their thread has since ended
- **THEN** the line still shows their name, their portrait and "Extra Builder", and never an internal id

#### Scenario: No two people share a name
- **WHEN** an extra is hired while a main teammate, a permanent hire or another extra already has a name
- **THEN** the extra gets a different name

#### Scenario: The role is not known
- **WHEN** an extra's role cannot be read, which is not expected in normal use
- **THEN** the role part reads "Extra, role not known" in the normal text colour, and never a bare "Extra teammate"
