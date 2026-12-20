# Spec Delta

## ADDED Requirements

### Requirement: The office also reads whether a pull request merges cleanly and how its checks are doing
For each open pull request that is not a draft, in a repository the owner lists, the office SHALL also read whether
it merges cleanly with the main line of work and whether its checks have passed, failed or are still running. It SHALL
only read, SHALL NOT read the names, logs or reasons of checks, and SHALL use no model to do it.

#### Scenario: A pull request opens
- **WHEN** a pull request on a listed repository opens for a feature branch
- **THEN** the office shows the feature as built and waiting for the owner

#### Scenario: A repository that is not listed
- **WHEN** a pull request is on a repository the owner has not listed
- **THEN** the office does not read it

#### Scenario: Reading never writes
- **WHEN** the office reads a pull request
- **THEN** it leaves no comment, review, label, merge or re-run of a check on it

#### Scenario: Only what is needed
- **WHEN** the office reads an open pull request's checks
- **THEN** it keeps only whether they have passed, failed or are still running, and not their names or logs

#### Scenario: Checks still queued or in progress
- **WHEN** at least one check of an open pull request is queued or in progress
- **THEN** the office keeps that the checks are still running, and nothing else about them

#### Scenario: Merged and closed pull requests
- **WHEN** a pull request is merged or closed
- **THEN** the office does not read its checks or whether it merges cleanly
