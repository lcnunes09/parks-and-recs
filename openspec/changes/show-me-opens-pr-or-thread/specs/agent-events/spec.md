## ADDED Requirements

### Requirement: Which pull request
A session that opens a pull request SHALL be able to tell the office which one: the repository it belongs to on
GitHub and its number, nothing else. The office SHALL build the address itself from those two facts, and SHALL
ignore a pull request that is not in the expected shape. A later pull request from the same session SHALL
replace the earlier one.

#### Scenario: A session opens a pull request
- **WHEN** a session creates pull request 42 in the repository you work on
- **THEN** the office knows that pull request 42 belongs to that session, and no text of the pull request, branch or code leaves the session

#### Scenario: Not a pull request
- **WHEN** a command prints something that merely looks like an address
- **THEN** the office learns no pull request from it

#### Scenario: A second pull request
- **WHEN** the same session opens another pull request
- **THEN** the office uses the newer one
