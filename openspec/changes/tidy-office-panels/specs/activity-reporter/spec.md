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
