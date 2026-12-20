# Spec Delta

## ADDED Requirements

### Requirement: The line only shows threads that are really waiting
A row SHALL show "Waiting ... for a <role>" only while the thread is actually waiting for a seat: no teammate with
its role is free, and no extra seat is open. A row that has been seated, or a thread that has finished, SHALL NOT
show as waiting. The count on the "N waiting" badge and in the Control tower SHALL follow the same facts.

#### Scenario: Rows leave the line
- **WHEN** four threads finish and four threads were waiting for builders
- **THEN** within the next refresh none of the four rows says "Waiting", and the "waiting · extras full" badge
  clears

#### Scenario: The line closes up
- **WHEN** the first thread in line is seated and two threads still wait
- **THEN** the next row now says "first in line" and the last one "2nd in line", with the waiting time each had

#### Scenario: Nobody flickers
- **WHEN** a seat frees and a thread takes it
- **THEN** no row appears in the line for a moment, disappears and appears again

#### Scenario: A finished row stays home
- **WHEN** a thread's seat frees after its plain report
- **THEN** its row stays in the Threads panel with the same words, is not archived because of that, and shows no
  teammate desk

#### Scenario: Nobody visibly working
- **WHEN** a new thread needs a Builder and every Builder seat is held only by archived rows or by threads left on
  a prompt for 4 hours
- **THEN** the new thread is seated at once and no "Waiting for a Builder" row appears

#### Scenario: Archive rules are unchanged
- **WHEN** a row whose seat was freed is quiet for 4 hours, or its pull request merges
- **THEN** it goes to the Archive exactly as before (now also freeing its seat), and a row that comes home from the Archive takes a seat like
  any thread that speaks again
