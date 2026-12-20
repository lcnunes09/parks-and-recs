# Spec Delta

## ADDED Requirements

### Requirement: A thread missing its title or role shows a short warning
A thread that reports no title, no role, or neither SHALL show one short warning on its row: "Needs fixing: no
title", "Needs fixing: no role" or "Needs fixing: no title or role". The row SHALL carry nothing else for it (no extra
line, link or button). It SHALL NOT show a branch name, a project name or a one-word label as if it were a title. The
same wording SHALL be used in the Threads panel, line rows, Chat entries and the Archive.

#### Scenario: Cloud thread with a made-up branch
- **WHEN** a cloud thread reports only the branch `claude/project-thread-0gs403`
- **THEN** its row reads "Needs fixing: no title or role" with its project and code 0gs403, not the branch name

#### Scenario: Only the role is missing
- **WHEN** a thread has a title but no role
- **THEN** its row shows the title and "Needs fixing: no role"

#### Scenario: Gap closes
- **WHEN** a flagged thread later reports its title or role
- **THEN** that part of the warning goes away, and the whole warning when nothing is missing

#### Scenario: Control tower
- **WHEN** one or more threads are flagged
- **THEN** the existing Control tower line counts them quietly, outside the Needs you count, with no new screen
