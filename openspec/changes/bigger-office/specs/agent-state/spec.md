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
