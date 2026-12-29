## ADDED Requirements

### Requirement: Antigravity connects as one plugin for every project
Connecting Antigravity SHALL be one command for the whole computer that installs a single toggleable
plugin, previews what will be added, backs up any existing copy, and waits for confirmation. Disconnecting
SHALL remove only the office plugin without touching the owner's setup or other tool connections. Every
project opened in Antigravity SHALL be covered, including on Windows when the office runs in Ubuntu.

#### Scenario: Connecting Antigravity shows the change and asks first
- **WHEN** the owner runs the Antigravity connect command
- **THEN** it shows the exact plugin contents it will install, keeps a backup if a copy already exists, and changes nothing until the owner says yes

#### Scenario: A new project in Antigravity is covered automatically
- **WHEN** the owner opens a project the office has never seen in Antigravity
- **THEN** that session's activity appears in the office with the project's name

#### Scenario: Disconnecting Antigravity removes only the office plugin
- **WHEN** the owner runs the Antigravity disconnect command
- **THEN** only the office plugin is removed
- **AND** the owner's own Antigravity customizations, Claude Code connection, and Codex connection are untouched

### Requirement: Antigravity shares the team's role instructions
Connecting Antigravity SHALL make the company's role profiles (Builder, Spec writer, UX designer, Reviewer,
QA tester, Release keeper, Generalist, and Quick fix) and shared working rules available inside Antigravity,
adapted so Antigravity uses its own tools while following the same company process. Updating and reconnecting
the office SHALL refresh those role profiles without overwriting the owner's own custom agents or rules.

#### Scenario: Builder profile is available in Antigravity
- **WHEN** the owner connects Antigravity to the office
- **THEN** the Builder profile and the other shared team role profiles are available in Antigravity with instructions adapted to Antigravity's tools

#### Scenario: Owner's own Antigravity customizations are untouched
- **WHEN** the owner already has their own custom agents or rules in Antigravity and connects or disconnects the office plugin
- **THEN** those custom agents and rules remain unchanged

### Requirement: Antigravity moments, roles and hand-offs are reported
The reporter SHALL turn session start, new turn start, tool start, tool finish, and turn completion into
office notes with the project name and reported model. Mid-turn model calls SHALL NOT repeat prompt-received
notes. Opening lines of a new turn SHALL yield only matched closed-list role, feature, and project labels,
never the prompt itself. Delegations to a roster helper SHALL report the hand-off.

#### Scenario: An Antigravity session shows its activity and tools
- **WHEN** the owner starts a session in Antigravity, sends a prompt, and Antigravity runs a tool and finishes its turn
- **THEN** the office receives notes for session start, prompt received, tool start, tool finish, and reply ready, with the project name, tool name, and reported model

#### Scenario: Mid-turn model calls do not repeat prompt received
- **WHEN** Antigravity calls the model multiple times after tool results within the same user turn
- **THEN** only the start of the turn reports prompt received

#### Scenario: Opening role and feature lines route the session without sending the prompt
- **WHEN** the owner's message begins with a role line and a feature line followed by a private request
- **THEN** the reporter sends only the matched role and feature values and never the rest of the message

#### Scenario: Delegating to a roster role helper reports a hand-off
- **WHEN** an Antigravity session starts a helper matching a role on the company roster
- **THEN** the office receives a hand-off note naming that roster helper

### Requirement: Antigravity privacy and speed
For Antigravity, the reporter SHALL send only allow-listed activity facts and SHALL NOT send prompts,
replies, code, file contents, command text, tool inputs, file paths, settings, or keys. Because Antigravity
waits for each hook to finish, the reporter SHALL return promptly (within half a second), succeed quietly
when the office is closed, slow, or refusing notes, and never block, alter, or answer Antigravity prompts or
tool calls.

#### Scenario: An Antigravity prompt with a secret never leaves the computer
- **WHEN** the owner sends Antigravity a message containing a password by mistake
- **THEN** the note says only that a prompt was received, with no part of the message text

#### Scenario: The office is closed while Antigravity works
- **WHEN** the office is not running and Antigravity uses a tool
- **THEN** Antigravity carries on normally, with no error shown and no stall

#### Scenario: Tool inputs are never sent
- **WHEN** Antigravity runs a command or edits a file containing sensitive text
- **THEN** the note names only the tool and nothing from its inputs or arguments
