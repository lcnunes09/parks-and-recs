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
Work done by a helper agent from the roster SHALL be reported as that character. Work in a main session
SHALL be reported as the default character chosen by the owner. Helpers not on the roster SHALL be reported
as the default character.

#### Scenario: The Reviewer's work shows on the Reviewer
- **WHEN** a main session hands work to the Reviewer helper
- **THEN** the notes for that work name the Reviewer

#### Scenario: Main sessions use the default character
- **WHEN** the owner chats with Claude Code directly in a project
- **THEN** the notes name the default character, with that project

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
