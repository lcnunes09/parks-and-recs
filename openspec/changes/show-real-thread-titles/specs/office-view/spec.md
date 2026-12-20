# Spec Delta

## ADDED Requirements

### Requirement: A thread with no title shows as a gap to fix
A thread that reports no title SHALL show as "Title missing" with its project and a short code that tells it apart,
in the same quiet warning style as "Role not chosen". It SHALL NOT show a branch name, a made-up branch, a project
name or a one-word label as if it were a title. The same name SHALL be used in the Threads panel, line rows, Chat
entries and the Archive.

#### Scenario: Cloud thread with a made-up branch
- **WHEN** a cloud thread reports only the branch `claude/project-thread-0gs403`
- **THEN** its row reads "Title missing · <project> · 0gs403", with the warning mark, not the branch name

#### Scenario: Title arrives later
- **WHEN** a thread shown as "Title missing" later reports a title
- **THEN** its row shows that title and the warning goes away

#### Scenario: Titled thread
- **WHEN** a thread reports a title
- **THEN** the title is shown as it is, with its role tag removed as today

#### Scenario: Control tower
- **WHEN** one or more threads lack a title
- **THEN** the Control tower counts them and says to run the cloud reporter publish and `parks-update`
