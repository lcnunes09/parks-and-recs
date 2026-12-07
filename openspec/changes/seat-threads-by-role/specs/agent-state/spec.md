# Spec Delta

## ADDED Requirements

### Requirement: A thread's kind of work comes from its branch or its title
The office SHALL work out what a thread is for from the kind its branch names, and otherwise from the first
verb of its title. A title with no listed first verb SHALL say nothing about the kind. Nothing beyond the title
and branch the office already receives SHALL be used.

#### Scenario: A title says investigating
- **WHEN** a new thread titled "Find why a teammate shows the wrong model" is on a branch that names no kind
- **THEN** the office treats it as an investigation

#### Scenario: The branch is stronger than the title
- **WHEN** a thread titled "Find why exports fail" moves to a branch that names a fix
- **THEN** the office treats it as building

#### Scenario: A title the office cannot read
- **WHEN** a thread's title starts with a word that is not on the list
- **THEN** the office does not guess a kind

### Requirement: Title verbs map to kinds
The first verb of a title SHALL map to a kind: Fix, Build, Add, Implement, Refactor to building; Find,
Investigate, Debug to investigating; Research, Compare, Explore to research; Spec, Plan, Propose to a proposal;
Document to documentation; Review, Audit to review; Test, Check, Verify to testing; Release, Ship, Publish to
releasing; Design, UI to design.

#### Scenario: A colon and capital letters do not matter
- **WHEN** a thread is titled "Investigate: slow start-up"
- **THEN** the office treats it as an investigation

### Requirement: A thread only goes to a teammate whose role fits
The office SHALL seat a thread on the teammate for its kind of work: proposals and documentation on the spec
writer; building and investigating on the builder; research on the generalist; review on the reviewer; testing
on the QA tester; releasing, tooling and build changes on the release keeper; design on the UX designer. The
office SHALL NOT place a thread on a teammate only because they are free.

#### Scenario: An investigation does not go to the spec writer
- **WHEN** a thread titled "Investigate why exports fail" starts and Sam is busy
- **THEN** the office shows it on Leo, never on Iris

#### Scenario: Research goes to the generalist
- **WHEN** a thread titled "Compare two chart libraries" starts and Sam is free
- **THEN** the office shows it on Sam

#### Scenario: A spec thread goes to Iris
- **WHEN** a new thread works on a spec branch and Iris is free
- **THEN** the office shows the thread on Iris

### Requirement: When the fitting teammate is busy, an extra teammate appears
When the teammate whose role fits a new thread already has a thread, the office SHALL add an extra teammate for
the new thread instead of using someone whose role does not fit. A thread of unknown kind SHALL go to the
generalist, or to an extra teammate when the generalist is busy. The owner MAY name more teammates for unknown
work in the team list. This replaces the earlier rule of giving such a thread the next free teammate in a fixed
order.

#### Scenario: The fitting teammate is busy
- **WHEN** a second fix thread starts while Leo already has a thread
- **THEN** an extra teammate appears for the second thread, and nobody else takes it

#### Scenario: Unknown work goes to the generalist
- **WHEN** a thread whose kind the office cannot tell starts and Sam is free
- **THEN** the office shows it on Sam, and on an extra teammate if Sam is busy

#### Scenario: The same choice on every computer
- **WHEN** the owner opens the office on two computers that receive the same notes
- **THEN** each thread shows on the same teammate on both

### Requirement: One thread can pass through several teammates, one at a time
When a thread's work moves to a new phase whose teammate is a different person, the office SHALL hand the thread
to that teammate, free the earlier teammate straight away, and keep it one thread: one row, one title, one
feature.

#### Scenario: From proposal to build
- **WHEN** a thread on Iris moves from a spec branch to a feature branch while Leo is free
- **THEN** the thread is now with Leo and Iris is free

#### Scenario: The next phase's teammate is busy
- **WHEN** a thread on Iris moves to a feature branch while Leo already has a thread
- **THEN** an extra teammate takes the thread and Iris is free

#### Scenario: A review request is not a hand-over
- **WHEN** a thread asks the reviewer for a review
- **THEN** the reviewer shows working on it, as today, and the thread's own teammate keeps it

### Requirement: The office hands a thread on only when it can tell
The office SHALL NOT hand a thread over when nothing says the phase changed, when the new kind fits the same
teammate, or because a teammate became free. While a thread has shown no kind at all, the first kind the office
learns SHALL seat the thread as if it had started there, not as a hand-over.

#### Scenario: The office cannot tell
- **WHEN** a thread's branch and title say nothing new
- **THEN** the thread stays with its teammate

#### Scenario: The same teammate for both phases
- **WHEN** a thread moves from a feature branch to a fix branch
- **THEN** the thread stays with Leo and nothing is shown as handed over

#### Scenario: The first kind is not a hand-over
- **WHEN** a thread starts as unknown work on Sam and its title, a moment later, says it is a fix
- **THEN** the thread is shown on Leo from the start, and Sam is not listed as an earlier teammate

### Requirement: The card says who has the thread now and who had it before
A thread's card SHALL show the teammate who has it now and, when it has been handed over, the teammates who had
it before, in order, each once. A teammate who handed a thread on SHALL show as free.

#### Scenario: Who had it before
- **WHEN** a thread went from Leo to Iris to Leo
- **THEN** its card shows it is with Leo now, with Iris listed as an earlier teammate

### Requirement: Seating works for any project
The office SHALL seat and hand over threads the same way for every project, on every computer and cloud
environment, with one team list serving all of them. It SHALL NOT depend on a project's name, a repository, a
folder path or a branch: a thread with no repository, no branch or no code (such as email work) is seated from
its title alone, and from the generalist when the title says nothing.

#### Scenario: Work with no repository
- **WHEN** a thread in a project with no repository is titled "Research newsletter tools"
- **THEN** the office shows it on Sam

#### Scenario: Any project name
- **WHEN** two threads in two different projects are titled "Fix a typo" and "Fix a layout bug"
- **THEN** both are building work, and they take different teammates because Leo can hold one thread at a time

#### Scenario: A cloud thread on a generic branch
- **WHEN** a cloud thread on a generic branch is titled "Write a spec for refunds" in a project the office has never heard of
- **THEN** the office shows it on Iris
