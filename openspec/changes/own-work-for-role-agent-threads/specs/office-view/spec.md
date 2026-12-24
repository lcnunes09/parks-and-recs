# Spec Delta

## ADDED Requirements

### Requirement: Threads that run as the same role get different names
Every thread that runs as a team role SHALL be seated like any other work thread: it takes the free regular teammate
with that role, and when that teammate is busy it takes a temporary teammate with a name no other teammate has. The
office SHALL never show the same teammate name on two threads at once.

#### Scenario: Four Reviewer threads at once
- **WHEN** four threads run as the Reviewer role at the same time
- **THEN** the first sits with the regular Reviewer and the other three each get a different temporary name

#### Scenario: A thread keeps its title
- **WHEN** such a thread's first message names its title
- **THEN** its row shows that title, and not "Needs fixing: no title"

#### Scenario: No title in the first message
- **WHEN** such a thread's first message has no title but its role is known
- **THEN** its row shows the role-based stand-in title and the quiet "no title" line under its state

#### Scenario: A helper never gets a row of its own
- **WHEN** a real helper works for a thread
- **THEN** the helper adds no row and takes no seat
