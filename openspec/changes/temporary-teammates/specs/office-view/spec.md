# Spec Delta

## ADDED Requirements

### Requirement: A role's people and queue at a glance
The Teammates view and the Threads panel SHALL show, for each role with extras or waiting threads, who works on it
and who waits, for example "UX designer: Amara and 2 extras working, 1 waiting in line". Each waiting thread SHALL
show its project, how long it has waited and "first in line" for the first. When nothing is waiting or extra, the
role SHALL show nothing more than today.

#### Scenario: Three things sent to one role at once
- **WHEN** three UX designer threads start together while Amara has none
- **THEN** Amara takes the first, extras take the second and the third, and the role reads "Amara and 2 extras working"

#### Scenario: More than the limit
- **WHEN** four extras already work and a fifth thread needs a builder while Leo has a thread
- **THEN** the builder role shows the thread waiting in line, with its project and wait

#### Scenario: Back to normal
- **WHEN** all extras of a role are laid off and no thread waits
- **THEN** the role shows only its regular teammate

### Requirement: The office never shows follow-ups it cannot see
The office SHALL NOT show a count of follow-up messages waiting inside a thread, because it cannot see them. The
queue it shows SHALL be made only of threads.

#### Scenario: A follow-up inside a busy thread
- **WHEN** the owner sends a follow-up message to a thread that is busy
- **THEN** the office shows no queue for it, and the thread keeps its person and its state
