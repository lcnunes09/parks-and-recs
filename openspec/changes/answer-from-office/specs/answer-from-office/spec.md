# Spec Delta

## ADDED Requirements

### Requirement: Answer an approval from Needs you
When answering from the office is switched on and an agent on this computer waits for your OK, its Needs you
entry SHALL show Approve and Deny, and SHALL show exactly what the agent wants to do. Your answer SHALL reach
the waiting session within a few seconds, and the session SHALL carry on as if you had answered in Claude Code.

#### Scenario: Approve a command
- **WHEN** Leo waits for your OK to run "npm test" and you press Approve in Needs you
- **THEN** Leo's session runs the command, and Leo leaves Needs you

#### Scenario: Deny a change
- **WHEN** Leo waits for your OK to change a file and you press Deny
- **THEN** Leo's session does not change the file and is told you said no

#### Scenario: Answered in Claude Code first
- **WHEN** you answer the same question in Claude Code before the office
- **THEN** the buttons in Needs you go away and nothing else is sent

### Requirement: Answers fail closed
The office SHALL never approve anything without your press of Approve. When the office is not running, no
window is open, the question waits longer than 10 minutes, or anything fails, the question SHALL fall back to
Claude Code's own prompt. An answer SHALL only be accepted from an office window that has the office key, for a
question that is still open.

#### Scenario: Office closed
- **WHEN** an agent asks for your OK while the office is not running
- **THEN** Claude Code asks you as it does today

#### Scenario: No answer in time
- **WHEN** nobody answers in the office for 10 minutes
- **THEN** Claude Code asks you, and the office entry says to answer there

#### Scenario: A stale or forged answer
- **WHEN** an answer arrives for a question that is closed, or without the office key
- **THEN** the office ignores it, and nothing is approved

### Requirement: What you approve stays private
The text of what an agent wants to do SHALL only be shown in the open question's Needs you entry. It SHALL NOT
be stored in the history, written to a log, shown anywhere else, or sent to the relay or other computers.

#### Scenario: After the answer
- **WHEN** you approve a command and later look at the history and the logs
- **THEN** the command's text is in neither

### Requirement: Off until switched on
Answering from the office SHALL be off until switched on in the office settings on that computer. When off,
Needs you SHALL work as it does today.

#### Scenario: Switched off
- **WHEN** the setting is off and an agent waits for your OK
- **THEN** Needs you says to answer in Claude Code, with no buttons
