# Spec Delta

## MODIFIED Requirements

### Requirement: The right character moves
Work done by a helper agent from the roster SHALL be reported as that character. Work in a main session SHALL
be reported as main-session work, and the office SHALL choose which teammate shows it. Helpers not on the
roster SHALL be reported as main-session work.

#### Scenario: The Reviewer's work shows on the Reviewer
- **WHEN** a main session hands work to the Reviewer helper
- **THEN** the notes for that work name the Reviewer

#### Scenario: Main sessions use the default character
- **WHEN** the owner chats with Claude Code directly in a project
- **THEN** the notes say it is main-session work, with that project, and the office picks the teammate

## ADDED Requirements

### Requirement: The kind of work, in one word
When a main session works in a repository on a branch whose name starts with a known kind of work (spec, docs,
feat, fix, refactor, perf, test, build, ci, chore, release), its notes SHALL carry that one word. Nothing else
about the branch SHALL leave the session. A branch with any other name SHALL send no kind.

#### Scenario: A fix branch
- **WHEN** a session works on a branch named for a fix
- **THEN** its notes carry the kind "fix" and nothing else from the branch name

#### Scenario: An unrecognized branch
- **WHEN** a session works on a branch that does not start with a known kind
- **THEN** its notes carry no kind

### Requirement: The team is available on every project
The setup command SHALL offer to make the team's helpers available to every project on that computer, showing
what it will add and asking first, and the disconnect command SHALL take them away again.

#### Scenario: A brand new project
- **WHEN** the owner starts Claude Code in a project created after setup
- **THEN** that session can hand work to the team's helpers and its activity shows in the office

### Requirement: One cloud setup covers every repository
One setup line in a cloud environment SHALL set up the reporter and the team's helpers for every cloud session
in that environment, whatever repository or project it works in. Where the reporter cannot be set up, the
session SHALL start and work as normal, sending nothing.

#### Scenario: A new Claude project on the Default environment
- **WHEN** the owner creates a new Claude project in another repository and starts a thread on the Default
  environment
- **THEN** that thread appears in the office on its own teammate, with no extra setup

#### Scenario: The relay can't be reached at setup
- **WHEN** a cloud session starts and the reporter cannot be set up
- **THEN** the session works as normal and simply does not show in the office
