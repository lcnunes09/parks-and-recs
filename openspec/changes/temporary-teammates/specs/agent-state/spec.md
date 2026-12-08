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
An extra SHALL do the job of the role they were hired for under the same rules as the role's main person: the same
sign-off rules, the same model rule and the same job desk items. An extra SHALL NOT be able to do more, or less,
than the main person.

#### Scenario: A second UX designer
- **WHEN** an extra UX designer is hired because Amara is busy
- **THEN** their card shows the UX designer role, Amara's sign-off rules and her model, with their own name and look

### Requirement: An extra shows what they joined for
An extra SHALL show the thread they joined for as "Joined for <thread>" on their card, and the office SHALL say so in
the chat when they arrive.

#### Scenario: Joining
- **WHEN** a second Builder thread starts while Leo has a thread
- **THEN** an extra builder arrives, their card says "Joined for" and the thread's title, and the chat has a line saying so

### Requirement: An extra is laid off when their thread is done
An extra SHALL leave the office when their thread ends, or after 30 minutes without news from it. A thread that is
waiting for the owner SHALL keep its extra, however long it waits. When an extra leaves, the office SHALL go back to
only its regular team and the extras still working.

#### Scenario: The thread ends
- **WHEN** the thread an extra builder joined for ends
- **THEN** the extra says they are finished, leaves, and the Teammates view no longer lists them

#### Scenario: A quiet thread
- **WHEN** the thread has sent no news for 30 minutes
- **THEN** the extra is laid off as if the thread had ended

#### Scenario: A thread waiting for the owner
- **WHEN** the thread has waited for the owner's answer for two hours
- **THEN** the extra is still there, and still shown as waiting for the owner

#### Scenario: Back to the original team
- **WHEN** the last extra of a role leaves
- **THEN** that role has only its regular teammate again

### Requirement: The same extra comes back for the same thread
When a thread that was laid off after quiet time sends news again, the office SHALL seat the same extra again, with
the same name, look and trait, if a seat is free. A thread that ended and starts again is a new thread and gets a
new extra.

#### Scenario: A quiet thread wakes up
- **WHEN** an extra's thread goes quiet, the extra is laid off, and the thread sends news ten minutes later
- **THEN** the same extra returns and the chat says they are back for that thread

#### Scenario: Their seat was taken
- **WHEN** the thread returns and all hire slots are used
- **THEN** it waits in line like any new thread, and the queue says so

### Requirement: Temporary teammates and permanent hires never overlap
Extras SHALL be temporary people for work roles, with their own limit. Agents the owner asked Claude to create
and approved on a card SHALL be permanent hires with their own cap, never seated by role, and never laid off when
a thread ends. The two SHALL NOT share a limit, a name or a card.

#### Scenario: A permanent hire and four extras
- **WHEN** a permanent hire is in the office and four extras work
- **THEN** the extras limit counts four, and the permanent hire is not counted

#### Scenario: A thread ends
- **WHEN** a thread ends while a permanent hire is in the office
- **THEN** only the extras whose threads ended are laid off

### Requirement: An extra always shows the role they cover
An extra SHALL be shown with their name and the role they were hired for everywhere they appear: on their card, in
the "Joined for" line, in the roster and Teammates rows, in the chat, and in every queue row that names them. The
label SHALL read like "Nova | Spec writer, extra", and SHALL NOT be only "Extra teammate".

#### Scenario: The card
- **WHEN** an extra spec writer named Nova is working
- **THEN** their card reads "Nova | Spec writer, extra"

#### Scenario: The joined line
- **WHEN** Nova joins for a thread
- **THEN** the chat and the card say that Nova, an extra spec writer, joined for that thread

#### Scenario: The roster and the queue
- **WHEN** the Teammates view lists Nova, and a queue row names the thread she took
- **THEN** both show "Spec writer, extra" next to her name

#### Scenario: The role is unknown
- **WHEN** an extra's role cannot be read
- **THEN** the card says "Role unknown, extra" so the gap is visible, and never a bare "Extra teammate"
