# Spec Delta

## ADDED Requirements

### Requirement: The office reads the state of pull requests, read-only
The office SHALL read, for each repository the owner lists, the state of its pull requests: open or draft, waiting
for a review, approved, passing or failing its checks, merged or closed. It SHALL only read, SHALL read nothing
beyond that state and the branch the pull request is on, and SHALL use no model to do it.

#### Scenario: A pull request opens
- **WHEN** a pull request on a listed repository opens for a feature branch
- **THEN** the office shows the feature as built and waiting for a review

#### Scenario: A repository that is not listed
- **WHEN** a pull request is on a repository the owner has not listed
- **THEN** the office does not read it

#### Scenario: Reading never writes
- **WHEN** the office reads a pull request
- **THEN** it leaves no comment, review, label or merge on it

### Requirement: A merged pull request approves its step
When a step's pull request is merged, the office SHALL count that step as approved, with no tap from the owner.
While the pull request is open, the office SHALL show a link to it and SHALL NOT show an Approve button for that
step. A step with no pull request, such as a prototype, keeps its Approve tap.

#### Scenario: The owner merges a spec pull request
- **WHEN** the owner merges the pull request of a spec step
- **THEN** the Spec step counts as approved and the feature moves on without a tap

#### Scenario: The pull request is still open
- **WHEN** a spec pull request is open and waiting for the owner
- **THEN** the row links to the pull request and shows no Approve button

#### Scenario: Closed without merging
- **WHEN** a pull request is closed without being merged
- **THEN** the step does not count as approved

#### Scenario: No GitHub access
- **WHEN** the office cannot read pull request state
- **THEN** the step keeps its Approve tap, as today

### Requirement: A finished phase with nobody on the next one is a warning
When a feature's phase is finished and no thread holds the next phase, the office SHALL show on the feature row
which role is needed and that nobody has it, and SHALL add one item to Needs you. It SHALL NOT start a thread.
The warning SHALL clear by itself when a thread for the next phase appears.

#### Scenario: A pull request nobody reviews
- **WHEN** a feature's pull request is open and no Reviewer thread works on the feature
- **THEN** the feature row says "Review: nobody yet" and Needs you asks for a review

#### Scenario: The next thread starts
- **WHEN** a Reviewer thread starts on that feature
- **THEN** the warning and the Needs-you item clear

#### Scenario: A merged pull request
- **WHEN** a feature's pull request is merged and no Release keeper thread works on it
- **THEN** the feature row says "Release: nobody yet"

#### Scenario: The office does not start work
- **WHEN** a phase has no thread
- **THEN** the office only shows and asks, and the coordinator starts the thread

### Requirement: The office works without GitHub
When GitHub is not connected or cannot be reached, the office SHALL show features from their threads alone, say that
GitHub is not connected, and SHALL NOT show a false "nobody yet".

#### Scenario: No access
- **WHEN** no GitHub access is set up
- **THEN** the feature rows show only what the threads say, with a note that GitHub is not connected

#### Scenario: GitHub is unreachable
- **WHEN** the office cannot reach GitHub for a while
- **THEN** it keeps the last state it read, marked as old, and shows no new warnings
