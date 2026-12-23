# Spec Delta

## ADDED Requirements

### Requirement: The reasons for a missing status are six fixed sentences
For an open pull request without a status, the reading SHALL carry exactly one reason from a closed set of six of
the office's own sentences (the same set the office view shows): the four already in use, "The office is not reading GitHub right now." (no token, GitHub
unreachable, or an old reading) and "Draft: checks are not read." (a draft). A reason SHALL NOT contain text from GitHub.

#### Scenario: Not reading at all
- **WHEN** the office has no usable reading of GitHub
- **THEN** every open pull request a thread names has the reason "The office is not reading GitHub right now."

#### Scenario: A draft
- **WHEN** a pull request is an open draft
- **THEN** its reason is "Draft: checks are not read." and it has no status

#### Scenario: Missing record
- **WHEN** a trusted reading has no record for an open pull request a thread names
- **THEN** its reason is "Not read yet. It is next in line."

#### Scenario: Counted as unread
- **WHEN** a draft has the reason "Draft: checks are not read."
- **THEN** it is not counted in the "N not read" of the ready list

#### Scenario: A status exists
- **WHEN** a pull request has a status
- **THEN** it carries no reason
