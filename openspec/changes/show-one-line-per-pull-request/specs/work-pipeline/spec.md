# Spec Delta

## ADDED Requirements

### Requirement: The office remembers the pull requests a thread reports
For each thread, the office SHALL remember up to 5 pull requests it was told about, keeping the newest when more
arrive, instead of only the last one. A pull request is "told about" when a command the thread ran printed its
address. The address rules and the allow-list SHALL NOT change, and no new data SHALL leave the computer.

#### Scenario: Two reported
- **WHEN** a thread reports a spec pull request and later a build pull request
- **THEN** the office remembers both

#### Scenario: A sixth
- **WHEN** a thread reports a sixth pull request
- **THEN** the oldest is forgotten and the five newest are kept

#### Scenario: The same one twice
- **WHEN** a thread reports the same pull request again
- **THEN** it is remembered once

### Requirement: Pull requests on the thread's own branch are added
For repositories the office reads, it SHALL also add the open and ended pull requests on the thread's own branch, under
the same exclusions as the existing branch rule (shared branch names such as main are never used). A pull request on
another branch, or in a repository the office does not read, SHALL stay unknown until the thread reports it.

#### Scenario: A pull request not reported
- **WHEN** a thread opens a pull request on its own branch without printing its address
- **THEN** the row still shows it once the office has read the repository

#### Scenario: A shared branch
- **WHEN** a pull request is on a branch named main
- **THEN** it is not attached to any thread by branch

#### Scenario: Elsewhere
- **WHEN** a pull request was opened on another branch and never reported
- **THEN** the office does not show it

### Requirement: Several pull requests share the reading budget fairly
The cap on pull requests read in one pass SHALL be shared across all threads, newest open first, so a thread with
several does not starve the others. A pull request without a fresh reading SHALL show no status.

#### Scenario: Many open
- **WHEN** more open pull requests exist than one pass may read
- **THEN** the newest are read first, and the rest show no status until a later pass

#### Scenario: Not read yet
- **WHEN** an open pull request has not been read in this pass
- **THEN** its line shows a plain badge and no status
