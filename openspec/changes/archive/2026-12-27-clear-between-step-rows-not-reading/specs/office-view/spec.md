# Spec Delta

## MODIFIED Requirements

### Requirement: A row between steps whose pull request cannot be read leaves after 4 hours
A row between steps that has a pull request the office cannot read ("Checks not read" because the token cannot see
the repository, cannot read checks, the reading failed, or the office is not reading GitHub on this computer) SHALL
move to the Archive after 4 hours with no news. A pull request that is merely not read yet SHALL NOT start this. A
row whose pull request is read and open SHALL stay until that pull request ends, whatever the quiet time.

#### Scenario: Unreadable pull request, closed thread
- **WHEN** a row is waiting for a Reviewer, its pull request shows "Checks not read" because the token cannot see
  the repository, and 4 hours pass with no news
- **THEN** the row moves to the Archive with the reason "No news for 4 hours"

#### Scenario: The office is not reading GitHub
- **WHEN** a row is waiting for a Reviewer, its pull request shows "Checks not read" because the office is not
  reading GitHub, and 4 hours pass with no news
- **THEN** the row moves to the Archive with the reason "No news for 4 hours"

#### Scenario: Not read yet
- **WHEN** a row's pull request shows "Checks not read" with the reason "not read yet" and 5 hours pass with no news
- **THEN** the row stays, and is judged again once the pull request is read

#### Scenario: A readable open pull request
- **WHEN** a row waiting for a Reviewer has an open pull request whose status is read, and 8 hours pass with no news
- **THEN** the row stays at home until that pull request merges or closes

#### Scenario: A draft pull request
- **WHEN** a row is waiting for a Reviewer, its only pull request is a draft, and 8 hours pass with no news
- **THEN** the row stays, because a draft is read and its author may still finish it

#### Scenario: The pull request ends first
- **WHEN** an unreadable pull request is later read and found merged
- **THEN** the row moves to the Archive as "Pull request merged", as for any ended pull request
