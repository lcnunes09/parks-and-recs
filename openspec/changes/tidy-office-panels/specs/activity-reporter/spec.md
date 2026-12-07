## ADDED Requirements

### Requirement: Projects are named after their repository
A session's project SHALL be named after the repository it works in, using the repository's name on GitHub (or
another host) when it has one, and the repository folder's name otherwise. A session that starts in a folder
outside any repository, with exactly one repository directly inside it, SHALL use that repository. Otherwise the
start folder's name SHALL be used, as before. Only the name SHALL leave the session, never the path, owner or host.

#### Scenario: A cloud thread
- **WHEN** a cloud thread starts in its home folder "user", which holds only the "parks-and-recs" repository
- **THEN** its work shows in project "parks-and-recs", not "user"

#### Scenario: A folder named differently
- **WHEN** you cloned "parks-and-recs" into a folder called "office" on your laptop
- **THEN** its work shows in project "parks-and-recs"

#### Scenario: No repository at all
- **WHEN** a session starts in a "notes" folder with no repository in or above it
- **THEN** its work shows in project "notes"

### Requirement: A cloud thread says which thread it is
In Claude's cloud, the reporter SHALL send the thread's id, so the office can link to it, when Claude Code makes the
id available. It SHALL send only the id, checked against the expected shape, never a link or anything else from the
session. The office SHALL build the link to claude.ai itself.

#### Scenario: A project thread
- **WHEN** a Claude project thread reports to the office
- **THEN** its notes carry its thread id, and the office links to that thread on claude.ai

#### Scenario: Something else in the id
- **WHEN** the id the session gives does not have the expected shape
- **THEN** the reporter sends no thread id
