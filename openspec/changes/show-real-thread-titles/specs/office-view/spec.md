# Spec Delta

## ADDED Requirements

### Requirement: A thread missing its title or role shows a warning that says what to fix
A thread that reports no title, no role, or neither SHALL show a quiet warning on its row that names what is missing
("Title missing", "Role missing" or "Title and role missing") and one line on what to do. It SHALL NOT show a branch
name, a project name or a one-word label as if it were a title. The warning SHALL be plain text with a link to the
fix steps, not a button that does nothing. The same name and warning SHALL be used in the Threads panel, line rows,
Chat entries and the Archive.

#### Scenario: Cloud thread with a made-up branch
- **WHEN** a cloud thread reports only the branch `claude/project-thread-0gs403`
- **THEN** its row reads "Title and role missing" with its project and code 0gs403, not the branch name

#### Scenario: Only the role is missing
- **WHEN** a thread has a title but no role
- **THEN** its row shows the title and the warning "Role missing"

#### Scenario: Gap closes
- **WHEN** a flagged thread later reports its title or role
- **THEN** that part of the warning goes away, and the whole warning when nothing is missing

#### Scenario: Control tower
- **WHEN** one or more threads are flagged
- **THEN** the Control tower counts them quietly (never in the Needs you count) and names the fix steps
