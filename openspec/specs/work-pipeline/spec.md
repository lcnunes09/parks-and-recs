# work-pipeline Specification

## Purpose

How the office shows a feature as a chain of threads: one row per piece of work with up to six steps, who holds the current step, what each step means, and how a merged pull request approves a step.

## Requirements

### Requirement: A feature is a chain of threads, sized by the change
A feature SHALL be done as a chain of threads, one per phase, each held by the teammate whose role is that phase.
The chain SHALL be sized by the change: a real feature runs prototype (only when it has screens), spec, build,
review and QA; a quick fix runs build and review. Either chain SHALL end with the release keeper's step once the
owner merges. The starter SHALL say which chain applies when the feature begins, and no phase SHALL be skipped
without being said.

#### Scenario: A real feature
- **WHEN** a feature with screens starts
- **THEN** its chain is prototype, spec, build, review and QA, each its own thread with its own teammate

#### Scenario: A quick fix
- **WHEN** a quick fix starts
- **THEN** its chain is build and review, and no spec, prototype or QA thread is expected

#### Scenario: Never the same specialist for the whole flow
- **WHEN** a feature has a prototype, a spec and a build
- **THEN** they are three threads held by the UX designer, the spec writer and the builder

### Requirement: Each phase hands on one result and says who is next
Each phase SHALL end with one result (the prototype, the spec pull request, the build pull request, the review
result, the test result) and a short hand-off note naming the role that goes next, the feature, and where the
result is. The next thread SHALL be started from that note, and SHALL wait for the owner's approval wherever the
owner's approval is required (the prototype, the spec and the merge). Findings from a review SHALL go back to a new
Builder thread, and then to a new Reviewer thread.

#### Scenario: A spec is finished
- **WHEN** the spec writer finishes a spec pull request
- **THEN** the hand-off note names the Builder as next, and the build thread starts only after the owner approves the spec

#### Scenario: A review finds problems
- **WHEN** the reviewer finishes with findings
- **THEN** a new Builder thread is started to fix them, and then a new Reviewer thread

### Requirement: A row is one piece of work, with up to six steps
The office SHALL show each piece of work as one row, shown by its current active step's thread. The row SHALL
carry up to six steps, in order: Design, Spec, Build, Review, QA and Ship, and only the steps its chain has.
Each step SHALL be credited to the teammate whose thread did it.

#### Scenario: A quick fix
- **WHEN** a quick fix is under way
- **THEN** its row draws exactly three steps: Build, Review and Ship

#### Scenario: The prototype and QA are their own steps
- **WHEN** a UX designer thread and a QA tester thread work on a feature
- **THEN** the row credits Design to the UX designer and QA to the QA tester

### Requirement: Threads join a row by the feature name they carry
A local thread SHALL carry the feature name in its branch (`<type>/<topic>`). A cloud thread sits on a branch of
its own (`claude/project-thread-<id>`), so it SHALL carry the feature name in its title, after the role tag
(`Builder: <feature> - <what>`), and the finishing teammate's hand-off note SHALL name the feature for the next
thread. A thread whose feature name the office cannot read SHALL be a one-step row, never guessed.

#### Scenario: A cloud thread joins by its title
- **WHEN** a cloud Reviewer thread is titled "Reviewer: seat-threads - check the spec"
- **THEN** it joins the row of the seat-threads feature, though its branch carries no feature name

### Requirement: The row shows the holder of the current step
The row SHALL show the teammate holding the current step (face, role and model). Each step is its own thread,
so the holder changes from step to step, and no single thread changes teammate.

#### Scenario: One piece of work across teammates
- **WHEN** a feature has a spec thread held by Iris and a build thread held by Leo
- **THEN** the feature shows one row, with Spec work by Iris and Build work by Leo, and the current holder is the teammate of the current step

#### Scenario: The reviewer's thread is a review
- **WHEN** a Reviewer thread works on the branch of a feature Leo built
- **THEN** the Review step shows work by the reviewer, and the Build step stays Leo's

#### Scenario: The holder changes by step
- **WHEN** the build step ends and a review thread starts on the same feature
- **THEN** the row's holder is the reviewer, and the builder is credited with Build

### Requirement: The steps say what they mean
Each step SHALL show its name and one of four looks: done, now, waiting on the owner, or not started. Tapping a
row SHALL list its steps in order, each as its step name, then role, teammate and model, with no extra words about
whether a step is done.

#### Scenario: Waiting on the owner
- **WHEN** the current step is waiting on the owner
- **THEN** that step shows as waiting on the owner, and earlier steps show as done

#### Scenario: The trail
- **WHEN** the owner taps a row
- **THEN** the office lists each step with its name, then the role, the teammate and the model of the thread that did it

### Requirement: Only active threads are listed
The office SHALL list only threads that are active or waiting for the owner. When a thread closes (a cloud thread:
goes quiet), its step stays on the row but the thread leaves the list. Between two steps, while no thread holds the next one, the work SHALL show as waiting for a
teammate with the next role, worded like any thread in the queue ("Waiting N min for a Reviewer"), and SHALL NOT
show the earlier teammate as still holding it.

#### Scenario: A closed thread
- **WHEN** a build thread closes and no review thread has started
- **THEN** the work shows as "Waiting 1 min for a Reviewer" instead of the builder's thread

#### Scenario: The next thread starts
- **WHEN** a Reviewer thread starts on that feature
- **THEN** the row shows the reviewer as the holder of the current step

### Requirement: A waiting thread stays listed and holds no hire slot
A thread that is waiting for the owner SHALL stay listed however long it waits, including a cloud thread that has
gone quiet. Only a thread that is neither waiting for the owner nor active leaves the list ("leaving when quiet"
for cloud threads, since the office cannot see them close). A waiting or quiet thread SHALL NOT keep a hired
extra: the extra is freed as soon as the thread stops working, so stale threads never fill the hire limit.

#### Scenario: Waiting for a long time
- **WHEN** a cloud thread has waited on the owner for two hours
- **THEN** it is still listed as waiting

#### Scenario: A waiting thread frees its extra
- **WHEN** an extra builder's thread is waiting on the owner and another thread needs a builder
- **THEN** the extra counts as free for the new thread

### Requirement: Work with no feature shows as a one-step row
A thread that has no feature (such as a Generalist look-into, a Builder finding a cause, or email work) SHALL
still appear as its own row, with one step, so no active thread is hidden. It SHALL NOT create a feature.

#### Scenario: Finding out something
- **WHEN** a Builder thread is finding out why something happens and has no feature branch
- **THEN** it shows as a one-step row on the builder, and no feature or later stages are created

### Requirement: A merged pull request approves its step, and an Approve button shows only without one
When a step's pull request is merged, the office SHALL count that step as approved, with no tap from the owner. A row
SHALL show an Approve button only on a step that has no pull request (a prototype), where the office can record the
owner's approval; it SHALL never show one on a step with a pull request. Where it cannot, the row links to the thread. The screen is owned by the Approve change (PR 253).

#### Scenario: The pull request is merged
- **WHEN** the owner merges the spec pull request
- **THEN** the Spec step counts as approved, with no tap

#### Scenario: The pull request is open
- **WHEN** a spec pull request is open and waiting for the owner
- **THEN** the row shows no Approve button, and the step is not counted as approved

#### Scenario: A step with no pull request
- **WHEN** a prototype step is waiting for the owner and the office can record the owner's approval
- **THEN** the row shows an Approve button

#### Scenario: The office cannot record the approval
- **WHEN** a step with no pull request is waiting and the office cannot record the owner's approval
- **THEN** the row shows only the link to the thread

#### Scenario: Closed without merging
- **WHEN** a pull request is closed without being merged
- **THEN** the step does not count as approved

### Requirement: Moving on is not approving
Starting the next phase SHALL NOT approve a step. A step is approved only by the owner, and for a step with a pull
request by its merge.

#### Scenario: A build starts before the spec is approved
- **WHEN** a build thread starts for a feature whose spec the owner has not approved or merged
- **THEN** the feature does not show the spec as approved
