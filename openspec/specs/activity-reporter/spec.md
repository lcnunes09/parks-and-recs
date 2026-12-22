# activity-reporter Specification

## Purpose

How Claude Code tells the office what its agents are doing: small hooks that send only allow-listed facts (never prompts, commands or file contents) to the local office, and how you connect and disconnect them safely.

## Requirements

### Requirement: One install covers every project
Connecting Claude Code to the office SHALL be one command for the whole computer, and disconnecting SHALL
be one command that restores the settings exactly as they were.

#### Scenario: Installing shows the change and asks first
- **WHEN** the owner runs the connect command
- **THEN** it shows the exact settings it will add, keeps a backup, and changes nothing until the owner says yes

#### Scenario: A new project is covered automatically
- **WHEN** the owner starts Claude Code in a project the office has never seen
- **THEN** that session's activity appears in the office with the project's name

#### Scenario: Disconnecting restores the settings
- **WHEN** the owner runs the disconnect command
- **THEN** the Claude Code settings are back to exactly what they were before connecting

### Requirement: Every meaningful moment is reported
The reporter SHALL send an activity note when a session starts, the owner sends a prompt, a tool starts, a
tool finishes, Claude Code needs the owner's attention, Claude Code asks for approval, a helper agent starts,
a helper agent finishes, and a session ends.

#### Scenario: Asking for approval shows in the office
- **WHEN** Claude Code asks the owner to approve running a command
- **THEN** the office receives a note that the agent is asking for approval

#### Scenario: A tool shows by name
- **WHEN** an agent starts using the Bash tool
- **THEN** the note names the tool "Bash" and nothing about what it runs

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

### Requirement: Nothing private leaves the session
The reporter SHALL send only the basics allowed by the activity rules, and SHALL NOT send prompts, replies,
code, file contents, command text, file paths, settings or keys.

#### Scenario: A prompt is never sent
- **WHEN** the owner sends a prompt containing a password by mistake
- **THEN** the note says only that a prompt was received, with no part of its text

#### Scenario: Command text is never sent
- **WHEN** an agent runs a command that contains a key
- **THEN** the note names only the tool, and no part of the command

### Requirement: Never gets in the way
The reporter SHALL NOT change what Claude Code does, SHALL finish within half a second, and SHALL succeed
quietly when the office is closed, slow or refusing notes.

#### Scenario: The office is closed
- **WHEN** the office is not running and an agent uses a tool
- **THEN** Claude Code carries on normally, with no error shown

#### Scenario: The office is slow
- **WHEN** the office takes 10 seconds to answer
- **THEN** the reporter gives up after half a second and Claude Code carries on

#### Scenario: Approval still works as usual
- **WHEN** Claude Code asks for approval while the reporter is installed
- **THEN** the owner is asked in Claude Code exactly as before, and the reporter never answers for them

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
