# Spec Delta

## ADDED Requirements

### Requirement: A fixed order for who sits where
Seats SHALL be given in this order: a thread that needs the owner, in the room for its role; regular teammates at
their own desks; hires in the hires wing; extras at a free hot desk in their role's home room, then in one of their
role's pods, which SHALL be built when all are full. The same set of people SHALL sit the same way on every
computer, and a seated person SHALL NOT be moved to make room for another unless a thread that needs the owner
requires it.

#### Scenario: A thread needs the owner and the room is full
- **WHEN** every desk in the Review room is taken by quiet teammates and a Review thread asks for the owner
- **THEN** the teammate on that thread sits in the Review room and a quiet teammate moves to a free desk elsewhere

#### Scenario: An extra's home room is full
- **WHEN** a Builder extra arrives and every hot desk in the Build room is taken
- **THEN** the extra sits in the Builder pod

#### Scenario: The pod is full too
- **WHEN** the Builder pod's four desks are taken and another Builder extra arrives
- **THEN** a further Builder pod is built and the extra sits in it

#### Scenario: No second computer difference
- **WHEN** two computers receive the same notes
- **THEN** both show everyone at the same seats

### Requirement: Seats never decide who works
Seats SHALL follow the people. The number of seats, wing blocks and pods SHALL NOT limit how many extras or hires
the office shows.

#### Scenario: Many extras of one role
- **WHEN** nine Builder threads are working and every hot desk of the Build room is taken
- **THEN** nine Builder extras are shown, in three pods, and none is shown as waiting

## MODIFIED Requirements

### Requirement: Hires are limited, across all projects
The office SHALL hire an extra teammate for every thread that needs one when nobody with the role is free, across
every project, with no default limit. The owner MAY set a limit for each role in the team list (zero means never
hire); only then does a thread past the limit show as working with no desk yet, and never as paused.

#### Scenario: The limit is reached
- **WHEN** six Builder threads are working and Leo has one of them
- **THEN** five extra Builders are shown, one for each of the other threads

#### Scenario: The limit is shared
- **WHEN** two projects each have three Builder threads working
- **THEN** each thread has a Builder, whichever project it belongs to

#### Scenario: The owner set a limit
- **WHEN** the owner set a limit of two extras for each role and a fourth Builder thread starts while Leo and two extras are busy
- **THEN** the thread shows as working with no desk yet, and no extra is hired for it

#### Scenario: Never hire
- **WHEN** the owner sets the limit to zero and a Builder thread starts while Leo has a thread
- **THEN** the second thread is shown as working with no desk yet

### Requirement: A hired extra shows its role
A hired extra SHALL show the role they were hired for ("Builder, extra"), sit at the seat the order in this change
gives them (a hot desk of their role, then a desk in one of their role's pods), use no tokens, and leave when their
thread ends.

#### Scenario: An extra builder
- **WHEN** an extra is hired for a Builder thread
- **THEN** their card says Builder and extra, and they leave when the thread ends
