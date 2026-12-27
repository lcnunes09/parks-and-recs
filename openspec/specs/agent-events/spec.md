# agent-events Specification

## Purpose

Every time one of your agents does something (starts work, uses a tool, needs your approval, finishes),
the office receives a short activity note about it. This spec describes what those notes may say, what the
office refuses to accept, and how it protects your private work. The technical format lives in the change's
design document.

## Requirements

### Requirement: Activity notes carry only the basics
An activity note SHALL say only which agent it is about, which work session, which project, what happened,
when it happened and where it came from. It MAY also carry the optional facts listed in "Optional session
facts". Anything else sent along SHALL be thrown away before the office uses or saves the note.

#### Scenario: A complete note is accepted
- **WHEN** the Builder starts running tests in Parks & Recs and the note has every required detail
- **THEN** the office accepts it and keeps exactly those details

#### Scenario: Extra details are thrown away
- **WHEN** a note also includes the words of the prompt or the contents of a file
- **THEN** the office throws those extra details away
- **AND** still accepts the rest of the note if it is otherwise fine

#### Scenario: Permission mode is kept
- **WHEN** a note says the session asks before edits
- **THEN** the office keeps that mode with the note

#### Scenario: Unknown permission mode is dropped
- **WHEN** a note gives a permission mode that is not on the list
- **THEN** the office drops the mode and still accepts the rest of the note

#### Scenario: Helper named on a hand-off
- **WHEN** the Generalist starts the Reviewer as a helper
- **THEN** the hand-off note names the Reviewer as the helper
- **AND** a helper name that is not on the roster is dropped

### Requirement: Only known kinds of activity
A note SHALL describe one of these moments: a session starts, the owner sends a prompt, a tool starts, a tool
finishes, the agent needs attention, the agent asks for approval, a helper agent starts, a helper agent
finishes, a session ends, a scheduled shift starts, or a scheduled shift ends.

#### Scenario: An unknown kind of activity is refused
- **WHEN** a note says the agent did something the office does not know, such as "launch rocket"
- **THEN** the office refuses the note and says the kind of activity was not recognised

### Requirement: Only known senders
A note SHALL come from one of two places: a Claude Code session on the owner's computer, or one of the
owner's scheduled tasks. Adding a new place SHALL need its own approved change.

#### Scenario: A note from an unknown place is refused
- **WHEN** a note claims to come from somewhere else, such as an email
- **THEN** the office refuses the note and says where it came from was not recognised

### Requirement: Sensible sizes and a clear time
Names (agents, sessions, projects, tools) SHALL be short, simple labels without spaces or symbols. The status
line SHALL be a single line of at most 80 characters, shown as plain text. Every note SHALL include the time
together with its time zone, so the office never guesses.

#### Scenario: A very long project name is refused
- **WHEN** a note names a project with 500 characters
- **THEN** the office refuses the note and says the project name is the problem

#### Scenario: Formatting in a status line is shown as typed
- **WHEN** a status line contains formatting code such as "<b>hi</b>"
- **THEN** the office shows exactly "<b>hi</b>" as text and never applies the formatting

#### Scenario: A time without a time zone is refused
- **WHEN** a note says it happened at "2026-12-04 10:00" with no time zone
- **THEN** the office refuses the note and says the time is the problem

### Requirement: Private work is never recorded
The office SHALL never accept or save the owner's prompts, the agent's replies, code, file contents, commands,
settings or passwords and keys.

#### Scenario: A prompt never reaches the office
- **WHEN** a note includes the owner's message to the agent
- **THEN** no part of that message appears in what the office keeps

#### Scenario: A status line that looks like a key is refused
- **WHEN** a status line looks like an API key, for example text starting with "sk-"
- **THEN** the office refuses the note without repeating the key anywhere

### Requirement: Refusals are safe to show
When the office refuses a note, it SHALL say which detail was wrong and why, and SHALL never repeat what was
sent.

#### Scenario: A refusal explains without repeating
- **WHEN** a note is refused because the agent's name contains a space
- **THEN** the refusal says the agent name broke the naming rule
- **AND** the refusal does not show the name that was sent

### Requirement: Optional session facts
A note MAY name the tool being used, include a short status line, give the session's permission mode and the
model it started on, say where the session runs, give the session's name when you named it, and for a
hand-off name the roster helper. Only when you switched it on MAY it carry the first words of your prompt as a
topic. A fact that is not in the expected shape SHALL be dropped and the rest of the note kept.

#### Scenario: Model and place are kept
- **WHEN** a session starts on claude-opus-5 in the desktop app
- **THEN** the note keeps the model and that it runs in the desktop app

#### Scenario: A topic that looks like a secret is dropped
- **WHEN** the topic setting is on and the prompt starts with an API key
- **THEN** the note carries no topic and is otherwise accepted

### Requirement: Replies are their own kind of activity
When an agent finishes a turn, the note SHALL say it replied, separate from the session ending.

#### Scenario: Turn ends, session goes on
- **WHEN** Claude Code finishes answering you and the session stays open
- **THEN** the note says the agent replied, not that the session finished

### Requirement: Which pull request
A session that opens a pull request SHALL be able to tell the office which one: the repository it belongs to on
GitHub and its number, nothing else. The office SHALL build the address itself from those two facts, and SHALL
ignore a pull request that is not in the expected shape. A later pull request from the same session SHALL
replace the earlier one.

#### Scenario: A session opens a pull request
- **WHEN** a session creates pull request 42 in the repository you work on
- **THEN** the office knows that pull request 42 belongs to that session, and no text of the pull request, branch or code leaves the session

#### Scenario: Not a pull request
- **WHEN** a command prints something that merely looks like an address
- **THEN** the office learns no pull request from it

#### Scenario: A second pull request
- **WHEN** the same session opens another pull request
- **THEN** the office uses the newer one
