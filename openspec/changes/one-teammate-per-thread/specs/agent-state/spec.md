# Spec Delta

## ADDED Requirements

### Requirement: Each running thread gets its own teammate
When a main session or cloud thread starts working, the office SHALL give it a teammate from the build team
(Sam, Iris, Amara, Leo, Priya, Kenji, Rosa) who has no running thread. The thread SHALL keep that teammate
until the session ends or has sent nothing for 30 minutes. Codex sessions and scheduled shifts SHALL keep their
own characters and SHALL never be given a thread. Every office SHALL make the same choice from the same notes.

#### Scenario: Four threads, four teammates
- **WHEN** four threads are working at the same time and none of them names its kind of work
- **THEN** the office shows four different teammates working, one thread each

#### Scenario: A thread keeps its teammate
- **WHEN** Leo was given a thread an hour ago and that thread starts a new turn
- **THEN** the office still shows the thread on Leo

#### Scenario: A finished thread frees the teammate
- **WHEN** Leo's thread ends, or sends nothing for 30 minutes
- **THEN** Leo is free for the next new thread

#### Scenario: The same choice on every computer
- **WHEN** the owner opens the office on two computers that receive the same notes
- **THEN** each thread shows on the same teammate on both

### Requirement: The teammate fits the work when the office can tell
When a new thread's kind of work is known, the office SHALL give it the teammate for that kind if that teammate
is free: specs and docs to Iris, features, fixes and refactors to Leo, tests to Kenji, releases, tooling and
build changes to Rosa. When the kind is not known, or that teammate is busy, the office SHALL give it the next
free teammate in a fixed order that the owner can change in the team list. The first unknown thread SHALL go to
Sam, so a single thread looks as it does today.

#### Scenario: A spec thread goes to Iris
- **WHEN** a new thread works on a spec branch and Iris is free
- **THEN** the office shows the thread on Iris

#### Scenario: The right teammate is busy
- **WHEN** a new fix thread starts while Leo already has a thread
- **THEN** the office shows it on the next free teammate in the fixed order

#### Scenario: Unknown work starts with Sam
- **WHEN** the only running thread does not name its kind of work
- **THEN** the office shows it on Sam

### Requirement: Everyone busy
When every build-team teammate has a running thread, the office SHALL give the next thread to the teammate
with the fewest threads (ties in the fixed order). That teammate's card SHALL list each of their threads, one
line each, and their status SHALL come from the most urgent one.

#### Scenario: An eighth thread
- **WHEN** seven threads are running on seven teammates and an eighth starts
- **THEN** the office shows it on one of them, whose card lists both threads

### Requirement: The card says what the thread is about
A teammate's card SHALL show the title and project of the thread they are working on, when the thread has a
title.

#### Scenario: Knowing what Leo is doing
- **WHEN** Leo works on a thread titled "Fix Safari export button" in Mobile App
- **THEN** Leo's card shows "Fix Safari export button" and Mobile App

### Requirement: Real hand-offs still show on the helper
When a thread hands work to a helper whose role is on the team, the office SHALL show that work on that
teammate, whichever teammate holds the thread.

#### Scenario: Leo's thread asks Priya for a review
- **WHEN** the thread on Leo hands work to the Reviewer helper
- **THEN** the office shows Leo handing off and Priya working on the review
