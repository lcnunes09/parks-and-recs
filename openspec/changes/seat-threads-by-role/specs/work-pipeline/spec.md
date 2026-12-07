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

### Requirement: A chain shows as one feature
The office SHALL show every thread of a feature on one feature row, joined by the feature name the threads share,
with each phase credited to the teammate who did it. The prototype shows under Spec and QA under Review until the
owner approves separate stages on the prototype.

#### Scenario: One feature across teammates
- **WHEN** a feature has a spec thread held by Iris and a build thread held by Leo
- **THEN** the feature shows one row, with Spec work by Iris and Build work by Leo

#### Scenario: The reviewer's thread is a review
- **WHEN** a Reviewer thread works on the branch of a feature Leo built
- **THEN** the review stage shows work by the reviewer, and the build stage stays Leo's

### Requirement: Moving on is not approving
Starting the next phase SHALL NOT approve a stage. A stage waiting for the owner SHALL stay in Needs you until the
owner approves it.

#### Scenario: Moving on is not approving
- **WHEN** a build thread starts while the proposal is still waiting for the owner
- **THEN** Needs you still asks the owner to approve the proposal

### Requirement: Finding out something is not a feature stage
A thread whose job is to find something out (a Builder thread finding a cause, or a Generalist thread doing
research) and that has no feature branch SHALL show on its teammate without creating a feature or a stage.

#### Scenario: Investigating is not a stage
- **WHEN** a Builder thread is finding out why something happens and has no feature branch
- **THEN** it shows on the builder without creating a feature or a stage
