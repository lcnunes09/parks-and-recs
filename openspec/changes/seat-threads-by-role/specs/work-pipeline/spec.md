# Spec Delta

## ADDED Requirements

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
The office SHALL show each piece of work as one row, joined by the feature name its threads share. The row SHALL
carry up to six steps, in order: Design, Spec, Build, Review, QA and Ship, and only the steps its chain has.
Each step SHALL be credited to the teammate whose thread did it.

#### Scenario: A quick fix
- **WHEN** a quick fix is under way
- **THEN** its row shows Build, Review and Ship only

#### Scenario: The prototype and QA are their own steps
- **WHEN** a UX designer thread and a QA tester thread work on a feature
- **THEN** the row credits Design to the UX designer and QA to the QA tester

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
row SHALL list its steps as role, teammate and model, in order, with no extra words about whether a step is done.

#### Scenario: Waiting on the owner
- **WHEN** the current step is waiting on the owner
- **THEN** that step shows as waiting on the owner, and earlier steps show as done

#### Scenario: The trail
- **WHEN** the owner taps a row
- **THEN** the office lists each step as the role, the teammate and the model of the thread that did it

### Requirement: Only active threads are listed
The office SHALL list only threads that are active. When a thread closes, its step stays on the row but the thread
leaves the list. Between two steps, while no thread holds the next one, the row SHALL show that it is waiting for
a teammate with the next role and SHALL NOT show the earlier teammate as still holding it.

#### Scenario: A closed thread
- **WHEN** a build thread closes and no review thread has started
- **THEN** the row shows "Waiting for a Reviewer" instead of the builder's thread

#### Scenario: The next thread starts
- **WHEN** a Reviewer thread starts on that feature
- **THEN** the row shows the reviewer as the holder of the current step

### Requirement: Work with no feature shows as a one-step row
A thread that has no feature (such as a Generalist look-into, a Builder finding a cause, or email work) SHALL
still appear as its own row, with one step, so no active thread is hidden. It SHALL NOT create a feature.

#### Scenario: Finding out something
- **WHEN** a Builder thread is finding out why something happens and has no feature branch
- **THEN** it shows as a one-step row on the builder, and no feature or later stages are created

### Requirement: A link to the work replaces an Approve button
Each row SHALL link to the pull request when one exists, and to its current thread. When a pull request exists,
the office SHALL NOT show an Approve button for its step: the owner reviews and merges the pull request, and the
step counts as approved once the pull request is merged. An Approve tap SHALL remain only for a step with no
pull request, such as a prototype, and for any step until the office can read pull request state
(`read-pr-state-for-phases`).

#### Scenario: A pull request exists
- **WHEN** a spec pull request is open and waiting for the owner
- **THEN** the row shows the pull request link, and no Approve button

#### Scenario: The pull request is merged
- **WHEN** the owner merges the spec pull request
- **THEN** the Spec step counts as approved, with no tap

#### Scenario: A prototype with no pull request
- **WHEN** a prototype is waiting for the owner
- **THEN** the row offers an Approve tap

### Requirement: The office only claims what it knows
A thread waiting on the owner SHALL say only what the office actually knows: "Allow this action" with the tool's
name and Allow and Not now buttons where the office can act on the answer; "Asked you a question" when the thread
asked one; otherwise "Needs you". Where the office cannot act on an answer, it SHALL say the thread is waiting and
link to the thread. The office SHALL NOT invent a summary of what a thread says, because it never reads text.

#### Scenario: A permission request
- **WHEN** a thread on this computer asks to run a command
- **THEN** the row says "Allow this action" with the tool's name, and offers Allow and Not now

#### Scenario: A request the office cannot answer
- **WHEN** a thread waits on the owner and the office cannot send the answer
- **THEN** the row says the thread is waiting, and links to the thread

#### Scenario: Nothing is invented
- **WHEN** a thread needs the owner for a reason the office does not know
- **THEN** the row says "Needs you" and shows no summary line

### Requirement: Moving on is not approving
Starting the next phase SHALL NOT approve a step. A step is approved only when the owner approves it, or when its
pull request is merged.

#### Scenario: A build starts before the spec is approved
- **WHEN** a build thread starts for a feature whose spec the owner has not approved or merged
- **THEN** the feature does not show the spec as approved
