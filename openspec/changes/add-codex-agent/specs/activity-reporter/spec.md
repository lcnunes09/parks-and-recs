## ADDED Requirements

### Requirement: Codex connects the same way
Connecting Codex to the office SHALL be one command for the whole computer, and disconnecting SHALL be one
command that restores Codex's settings exactly as they were. Connecting Claude Code and connecting Codex SHALL
be independent: either can be on without the other.

#### Scenario: Connecting Codex shows the change and asks first
- **WHEN** the owner runs the Codex connect command
- **THEN** it shows the exact hooks it will add, keeps a backup, and changes nothing until the owner says yes

#### Scenario: Disconnecting Codex restores its settings
- **WHEN** the owner runs the Codex disconnect command
- **THEN** Codex's hook settings are back to exactly what they were before connecting
- **AND** Claude Code's connection is untouched

### Requirement: Codex moments are reported as the Codex teammate
The reporter SHALL turn Codex's session start, prompt, tool start, tool finish, approval request, helper start,
helper finish, reply and session end into the same kinds of notes as for Claude Code, all naming the Codex
teammate from the roster, with the project and the model Codex reported.

#### Scenario: A Codex session shows on its teammate
- **WHEN** the owner starts Codex in the parks-and-recs project
- **THEN** the office receives a note that the Codex teammate started a session in parks-and-recs, with its model

#### Scenario: Codex asks for approval
- **WHEN** Codex asks the owner to approve running a command
- **THEN** the office receives a note that the Codex teammate is asking for approval

#### Scenario: A Codex helper shows on the Codex teammate
- **WHEN** Codex starts a helper agent
- **THEN** the work shows on the Codex teammate, because the helper is not on the roster

### Requirement: Codex privacy and speed
For Codex, the reporter SHALL follow the same rules as for Claude Code: only the basics allowed by the activity
rules, never prompts, replies, code, file contents, command text, file paths, settings or keys; finish within
half a second; succeed quietly when the office is closed, slow or refusing notes; and never answer Codex's
approvals or change what Codex does.

#### Scenario: A Codex prompt is never sent
- **WHEN** the owner sends Codex a prompt containing a password by mistake
- **THEN** the note says only that a prompt was received, with no part of its text

#### Scenario: The office is closed while Codex works
- **WHEN** the office is not running and Codex uses a tool
- **THEN** Codex carries on normally, with no error shown

#### Scenario: Codex approval still works as usual
- **WHEN** Codex asks for approval while the reporter is connected
- **THEN** the owner is asked in Codex exactly as before, and the reporter never answers for them
