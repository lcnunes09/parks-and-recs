# Spec Delta

## ADDED Requirements

### Requirement: Free teammates are those with no thread
A teammate SHALL count as free when they hold no active thread. Every teammate, free or not, SHALL have a portrait.
Where the Threads panel lists free teammates, and the link that opens the teammates page, is set by the Threads
panel change (`name-the-ask-in-needs-you`).

#### Scenario: A free teammate
- **WHEN** a teammate has no thread
- **THEN** they count as free and show their portrait and role

#### Scenario: A teammate on a thread
- **WHEN** a teammate holds an active thread
- **THEN** they do not count as free

### Requirement: A Teammates view on the Board
The Board page SHALL offer a switch between Threads and Teammates, without a sixth tab. The Teammates view SHALL
list every teammate, free ones last, each with a portrait, their role, what they are on now with its project, their
model and their work tokens today. It SHALL NOT list earlier steps.

#### Scenario: A teammate on a thread
- **WHEN** the owner opens the Teammates view while Leo has a build thread
- **THEN** Leo's row shows the thread, its project, his model and his work tokens

### Requirement: The Teammates view counts and opens
Above the list the Teammates view SHALL count the teammates, the hired extras and the threads waiting in line.
Tapping a teammate SHALL open their card, as in the office. Hired extras SHALL be marked ("Builder, extra"), and
the thread with no role yet SHALL show held on Sam.

#### Scenario: The count line
- **WHEN** nine teammates are listed, one of them hired, and one thread is waiting in line
- **THEN** the view says nine teammates, one extra and one waiting in line

#### Scenario: Open a teammate
- **WHEN** the owner taps a teammate in the view
- **THEN** the teammate's card opens

#### Scenario: A hired extra
- **WHEN** an extra builder has been hired
- **THEN** the view lists them as "Builder, extra" until their thread ends

#### Scenario: The phone
- **WHEN** the owner uses the phone
- **THEN** the switch keeps the five tabs, and the Teammates view shows one card per teammate
