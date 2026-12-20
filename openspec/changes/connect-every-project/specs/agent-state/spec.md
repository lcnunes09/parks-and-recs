# Spec Delta

## ADDED Requirements

### Requirement: A thread with no role is a Generalist thread, marked as not chosen
A thread that arrives without a role SHALL be seated as a Generalist (an extra Generalist when the regular one is
busy, under the same limit and queue as any extra) and SHALL be marked "Role not chosen" in the Threads panel. The
office SHALL NOT guess a role from the project, branch, title words or anything the thread says. This replaces the
earlier holding place on the Generalist labelled "no role yet".

#### Scenario: A thread started by hand
- **WHEN** a thread starts in any project with no role in its title or first message
- **THEN** it is seated as a Generalist and its row says "Role not chosen"

#### Scenario: Two untagged threads at once
- **WHEN** a second thread with no role starts while the first holds the regular Generalist
- **THEN** the second is an extra Generalist, and both rows say "Role not chosen"

### Requirement: One tap chooses the role
Each "Role not chosen" row SHALL show one tap per role, always visible on the row however many such rows there are. Choosing one SHALL seat the thread on that role's teammate
for the rest of its life, remove the "Role not chosen" mark, and be remembered on every computer. A role found
later in the thread's own title or first message SHALL NOT override a role she chose.

#### Scenario: She chooses Reviewer
- **WHEN** she taps Reviewer on a "Role not chosen" row
- **THEN** the thread moves to the reviewer, the mark goes, and the choice is the same on her other computers

### Requirement: Untagged threads are never silent
The Threads panel SHALL show how many threads have no role chosen, in one quiet line between the panel header and the first
project, so an untagged thread cannot go unnoticed. The line SHALL be hidden at zero and SHALL NOT raise the Needs you count.

#### Scenario: Three untagged threads
- **WHEN** three threads have no role chosen
- **THEN** the panel says "3 threads need a role", and the Needs you count is unchanged
