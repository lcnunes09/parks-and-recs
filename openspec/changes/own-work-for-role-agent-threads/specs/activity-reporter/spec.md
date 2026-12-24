# Spec Delta

## ADDED Requirements

### Requirement: A thread that runs as a team role is reported as a thread
A note from a thread that runs as a team role, and is not a helper handed a job by another thread, SHALL be reported
as that thread's own work, with its title, role, work name and project name lines when the first message has them.

#### Scenario: A thread started as a Reviewer
- **WHEN** a thread runs as the Reviewer role and its first message has `Role:`, `Feature:` and `Project:` lines
- **THEN** its notes carry that role, work name and project name

### Requirement: The role label stands in for a missing role line
When such a thread's first message has no role line, its notes SHALL carry the role label as the role.

#### Scenario: No role line
- **WHEN** a thread runs as the Reviewer role and its first message has no role line
- **THEN** its notes carry "Reviewer" as the role

### Requirement: A real helper stays a helper
A note from a real helper SHALL be reported as the teammate it helps with and SHALL carry no title, role, work name
or project name.

#### Scenario: A real helper
- **WHEN** a Builder thread hands a small job to the Reviewer as a helper
- **THEN** the helper's notes show as the Reviewer teammate and carry no title, role, work name or project name
