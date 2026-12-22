# Spec Delta

## ADDED Requirements

### Requirement: A pull request that is looked up on its own is also read for health
When a thread's pull request is not among the newest ones the office reads in bulk and is looked up on its own, and
it is open and not a draft, the office SHALL also read whether it merges cleanly and how its checks are doing, inside
the same limit on reads per pass. It SHALL read only, and keep only the same facts as for any other pull request.

#### Scenario: An older open pull request
- **WHEN** a row points to an open pull request outside the newest ones, and a read is left in this pass
- **THEN** the office reads its conflicts and checks, and the row shows the same status as any other pull request

#### Scenario: No read left in this pass
- **WHEN** the limit on reads for this pass is used up
- **THEN** the pull request is read in a later pass, and meanwhile it has no status and its row says it was not read yet

### Requirement: A reading says why a pull request has no status
For each open pull request without a status, the reading SHALL carry a reason: the token cannot see the repository,
the token cannot read checks, the read failed, or not read yet. A reason SHALL NOT contain any text from GitHub,
only the office's own fixed words.

#### Scenario: A reason for each gap
- **WHEN** an open pull request has no status
- **THEN** its record carries exactly one of the four reasons

#### Scenario: A pull request with a status
- **WHEN** a pull request has a status
- **THEN** it carries no reason
