# work-pipeline Specification

## Purpose

Shows each piece of work as a feature that moves through four stages, Spec, Build, Review and Ship, with the
teammate on it, so the owner can see what is being made, where it is, and what is waiting for her.

## ADDED Requirements

### Requirement: Features inside projects
The office SHALL show each piece of work as a feature of a project, named after the topic of the branch it is
on. A teammate's card SHALL show the feature and the project, for example "show-questions-in-needs-you in
parks-and-recs". A thread on a branch with no topic SHALL show no feature until the owner names it.

#### Scenario: A teammate working on a feature
- **WHEN** Leo's thread works on a branch for show-questions-in-needs-you in parks-and-recs
- **THEN** Leo's card shows that feature and that project

#### Scenario: A spec and its code are one feature
- **WHEN** one thread works on the branch spec/show-questions-in-needs-you and another on feat/show-questions-in-needs-you
- **THEN** the office shows them as the same feature, at different stages

#### Scenario: No feature name
- **WHEN** a thread works on a branch whose name carries no topic
- **THEN** the card shows no feature, and the owner can name it in the office

### Requirement: Four stages in order
A feature SHALL be in one of four stages in this order: Spec, Build, Review, Ship. The office SHALL show it in the
stage where work was last seen: spec and docs work in Spec; feature, fix, refactor and performance work in
Build; a reviewer's work in Review; release, tooling and build-tool work in Ship.

#### Scenario: A feature moves from spec to build
- **WHEN** work starts on a feat branch for a feature that was in Spec
- **THEN** the office shows the feature in Build

#### Scenario: Review is seen from the reviewer's work
- **WHEN** a thread hands work on a feature to the Reviewer
- **THEN** the office shows the feature in Review

### Requirement: The owner's approval moves a feature on
The office SHALL NOT decide that a stage is approved. It SHALL show a feature that is finished in a stage and
needs the owner's approval as waiting for her in Needs you, and SHALL record her approval when she gives it.

#### Scenario: A spec waiting for approval
- **WHEN** the Spec writer has finished a spec for a feature and the owner has not approved it
- **THEN** Needs you lists "approve the proposal for show-questions-in-needs-you"

#### Scenario: Approving
- **WHEN** the owner approves the proposal in the office
- **THEN** the feature shows as ready for Build

### Requirement: Ready for the next stage
A feature that is approved for the next stage and has no work on it SHALL show in the Board under "Ready for"
that stage's teammate. The office SHALL never start the work itself.

#### Scenario: Ready for Leo
- **WHEN** the spec for a feature is approved and nobody is working on it yet
- **THEN** the Board shows the feature as ready for Leo

#### Scenario: Everyone is busy
- **WHEN** a feature is ready for Build and every teammate is busy
- **THEN** it stays listed as ready, and when its thread starts it gets an extra teammate like any other thread

### Requirement: The same teammates in every project
The teammates and the pipeline SHALL belong to the owner, not to any one project. A teammate who is free SHALL
be used for work in any project, in any repository or in work that has no repository, such as email or
documents. The office SHALL add an extra teammate only when every regular teammate is busy, whatever projects
they are busy in. A teammate's card SHALL show the project of the work they are on, and a teammate SHALL never
be tied to one project unless the owner hired them for it.

#### Scenario: A second project reuses a free teammate
- **WHEN** Leo is free and the owner starts build work in a different project
- **THEN** the office shows Leo on it, with that project's name

#### Scenario: Busy in another project
- **WHEN** Leo is busy in one project and the owner starts build work in another
- **THEN** the work goes to the next free teammate, or to an extra teammate if every one is busy

#### Scenario: Work without a repository
- **WHEN** a thread works on something with no branch, such as sorting email
- **THEN** it still gets a teammate the same way, shows no feature until the owner names one, and needs no stage

### Requirement: Features on the Board and Projects
The Board and the Projects tab SHALL list each project's features, with the four stages as steps, the teammate
on each stage, and which are waiting for the owner.

#### Scenario: A project with two features
- **WHEN** a project has one feature in Build and one in Spec
- **THEN** the Board shows both rows with their stage and teammate
