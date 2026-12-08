# Spec Delta

## ADDED Requirements

### Requirement: The office reads the state of pull requests, read-only
The office SHALL read, for each repository the owner lists, the state of its pull requests: open or draft, passing
or failing its checks, merged or closed. It SHALL only read, SHALL read nothing beyond that state and the branch the
pull request is on, and SHALL use no model to do it. It SHALL NOT read a review state: the owner's merge is the
approval, because a pull request an agent opens carries the owner's own login.

#### Scenario: A pull request opens
- **WHEN** a pull request on a listed repository opens for a feature branch
- **THEN** the office shows the feature as built and waiting for the owner

#### Scenario: A repository that is not listed
- **WHEN** a pull request is on a repository the owner has not listed
- **THEN** the office does not read it

#### Scenario: Reading never writes
- **WHEN** the office reads a pull request
- **THEN** it leaves no comment, review, label or merge on it

### Requirement: A merged pull request approves its step
When a step's pull request is merged, the office SHALL count that step as approved, with no tap from the owner. A row
SHALL show an Approve button only on a step with no pull request (a prototype), where the office can record the owner's approval;
a step with a pull request never has one and links to the pull request instead. Where it cannot, the row
shows only the link to the thread.

#### Scenario: The owner merges a spec pull request
- **WHEN** the owner merges the pull request of a spec step
- **THEN** the Spec step counts as approved and the feature moves on without a tap

#### Scenario: The pull request is still open
- **WHEN** a spec pull request is open and waiting for the owner
- **THEN** the row links to the pull request, shows no Approve button, and the step is not approved

#### Scenario: Closed without merging
- **WHEN** a pull request is closed without being merged
- **THEN** the step does not count as approved

### Requirement: A finished phase with nobody on the next one shows as waiting for a teammate
When a feature's phase is finished and no thread holds the next phase, the office SHALL show the work as waiting for
a teammate with the next role, worded like any queued thread ("Waiting N min for a Reviewer"), as set by
`seat-threads-by-role`. It SHALL NOT add a Needs-you item or any other new alert, and SHALL NOT start a thread. The
wording clears by itself when a thread for the next phase appears. A spec pull request has no review phase, so it
never waits for a Reviewer.

#### Scenario: A build pull request nobody reviews
- **WHEN** a build pull request is open and no Reviewer thread works on the feature
- **THEN** the work shows as "Waiting N min for a Reviewer"

#### Scenario: The next thread starts
- **WHEN** a Reviewer thread starts on that feature
- **THEN** the waiting wording clears

#### Scenario: A spec pull request
- **WHEN** a spec pull request is open and the owner has not merged it
- **THEN** the work shows as waiting for the owner, not for a Reviewer

#### Scenario: A merged pull request
- **WHEN** a feature's pull request is merged and no Release keeper thread works on it
- **THEN** the work shows as "Waiting N min for a Release keeper"

#### Scenario: The office does not start work
- **WHEN** a phase has no thread
- **THEN** the office only shows it, and the coordinator starts the thread

### Requirement: The office works without GitHub
When GitHub is not connected or cannot be reached, the office SHALL show features from their threads alone and SHALL
NOT show a false "waiting for a teammate" from pull request facts. Any visible note that GitHub is not connected, or
mark on old facts, is a new screen element that needs the owner's approval on the prototype first.

#### Scenario: No access
- **WHEN** no GitHub access is set up
- **THEN** the rows show only what the threads say, and a step with a pull request keeps its pull request link and
  nothing else: no Approve button and no extra text, because the owner merges on GitHub

#### Scenario: GitHub is unreachable
- **WHEN** the office cannot reach GitHub for a while
- **THEN** it keeps the last state it read, starts no new waiting wording from it, and a step with a pull request keeps only its pull request link; it moves on again when GitHub can be read
