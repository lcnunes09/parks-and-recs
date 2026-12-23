# Spec Delta

## ADDED Requirements

### Requirement: A fixed order for who sits where
Seats SHALL be given in this order: a thread that needs the owner, in the room for its role; regular teammates at
their own desks; hires in the hires wing; extras at a free hot desk in their role's home room, then in their
role's pod, then at a standing desk; then the waiting line. The same set of people SHALL sit the same way on every
computer, and a seated person SHALL NOT be moved to make room for another unless a thread that needs the owner
requires it.

#### Scenario: A thread needs the owner and the room is full
- **WHEN** every desk in the Review room is taken by quiet teammates and a Review thread asks for the owner
- **THEN** the teammate on that thread sits in the Review room and a quiet teammate moves to a free desk elsewhere

#### Scenario: An extra's home room is full
- **WHEN** a Builder extra arrives and every hot desk in the Build room is taken
- **THEN** the extra sits in the Builder pod

#### Scenario: Pod and room both full
- **WHEN** the Builder pod is also full
- **THEN** the extra sits at a standing desk

#### Scenario: No second computer difference
- **WHEN** two computers receive the same notes
- **THEN** both show everyone at the same seats

### Requirement: Seats never decide the limits
The number of extras allowed at once and the number of hires allowed SHALL come from their own changes, not from the
seats that exist. Building more seats SHALL NOT raise any limit.

#### Scenario: Four extras for each role
- **WHEN** the limit is four extras for each role and four Builder extras work
- **THEN** the Builder pod holds all four, and a fifth Builder thread waits in line while a Reviewer thread still gets a seat

#### Scenario: A limit change needs no new building
- **WHEN** the extras limit changes later
- **THEN** the existing pods already hold four desks each and no new building is needed

## MODIFIED Requirements

### Requirement: Hires are limited, across all projects
The office SHALL hire at most four extra teammates for each role at a time, across every project, or the number
the owner sets in the team list (zero means never hire), which also counts for each role. Extras of different
roles SHALL NOT use each other's allowance.

#### Scenario: The limit is reached
- **WHEN** four extra Builders are working and a new thread needs a builder while Leo has a thread
- **THEN** the office does not hire a fifth extra Builder, and the thread is shown as waiting for a Builder

#### Scenario: The limit is shared
- **WHEN** two projects have two extra Builders each and a third Builder thread in either project needs one
- **THEN** it waits, whichever project it belongs to

#### Scenario: Another role is not blocked
- **WHEN** four extra Builders are working and a thread needs a Reviewer while Priya has a thread
- **THEN** the office hires an extra Reviewer

#### Scenario: Never hire
- **WHEN** the owner sets the limit to zero and a Builder thread starts while Leo has a thread
- **THEN** the second thread is shown as waiting for a Builder

### Requirement: A hired extra shows its role
A hired extra SHALL show the role they were hired for ("Builder, extra"), sit at the seat the order in this change
gives them (a hot desk of their role, then a desk in their role's pod, then a standing desk), use no tokens, and
leave when their thread ends.

#### Scenario: An extra builder
- **WHEN** an extra is hired for a Builder thread
- **THEN** their card says Builder and extra, and they leave when the thread ends
