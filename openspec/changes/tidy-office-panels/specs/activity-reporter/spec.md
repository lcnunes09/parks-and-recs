## ADDED Requirements

### Requirement: Every piece of work has a sensible project name
Every session's work SHALL belong to one project with a sensible name: its repository's name, else the area its
agent names (such as "Email"), else its folder's name, else "Other work". A home or system folder SHALL never be
a project name. Only the name SHALL leave the session, never a path, owner or host.

#### Scenario: A cloud thread in a repository
- **WHEN** a cloud thread starts in its home folder "user", which holds only the "parks-and-recs" repository
- **THEN** its work shows in project "parks-and-recs", not "user"

#### Scenario: A folder named differently
- **WHEN** you cloned "parks-and-recs" into a folder called "office" on your laptop
- **THEN** its work shows in project "parks-and-recs"

#### Scenario: Work that is not code
- **WHEN** the inbox manager's scheduled task runs in a cloud session with no repository, and the team defines
  its area as "Email"
- **THEN** its work shows in project "Email", not "user" and not a folder name

#### Scenario: Naming order
- **WHEN** a session could take its name from several places
- **THEN** it uses the first that applies: its repository, the single repository inside its start folder, its
  agent's area, its start folder's name, "Other work"

#### Scenario: A plain folder
- **WHEN** a session starts in a "notes" folder with no repository in or above it
- **THEN** its work shows in project "notes"

#### Scenario: Nothing to go on
- **WHEN** a session with no repository starts in its home folder and its agent names no area
- **THEN** its work shows in project "Other work"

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
