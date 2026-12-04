# agent-events Specification

## Purpose

Defines the single event format that every agent source is converted into, which fields it may carry, how it
is validated, and what must never be recorded, so the office can show agent activity safely.

## Requirements

### Requirement: Agent event fields
An agent event SHALL contain exactly these fields: event id, agent id, session id, project name, event type,
occurred-at time, and source, plus an optional tool name and an optional short status label. No other field
SHALL be kept.

#### Scenario: Valid event is accepted
- **WHEN** an event arrives with all required fields set to valid values
- **THEN** it is accepted and keeps exactly the allowed fields

#### Scenario: Unknown fields are dropped
- **WHEN** an event arrives with an extra field such as "prompt" or "file_contents"
- **THEN** the extra field is removed before the event is used or stored
- **AND** the remaining event is accepted if it is otherwise valid

### Requirement: Supported event types
The event type SHALL be one of: session_started, prompt_received, tool_started, tool_finished,
needs_attention, approval_requested, subagent_started, subagent_finished, session_finished,
scheduled_run_started, scheduled_run_finished.

#### Scenario: Unsupported event type is rejected
- **WHEN** an event arrives with the type "launch_rocket"
- **THEN** the event is rejected with a reason that names the invalid type

### Requirement: Event sources
The source SHALL be one of: claude_code_hook, scheduled_task. New sources SHALL be added only by a new change.

#### Scenario: Unknown source is rejected
- **WHEN** an event arrives with the source "email_body"
- **THEN** the event is rejected with a reason that names the invalid source

### Requirement: Field limits
Ids, project names and tool names SHALL be at most 128 characters of letters, digits, dot, dash, underscore
or colon. The status label SHALL be plain text of at most 80 characters. Occurred-at SHALL be a valid date
and time with a time zone.

#### Scenario: Oversized field is rejected
- **WHEN** an event arrives with a project name of 500 characters
- **THEN** the event is rejected with a reason that names the field

#### Scenario: Markup in the status label is kept as plain text
- **WHEN** an event arrives with the status label "<b>hi</b>"
- **THEN** the label is accepted as the literal text "<b>hi</b>" and is never treated as markup

#### Scenario: Missing time zone is rejected
- **WHEN** an event arrives with the occurred-at value "2026-12-04 10:00"
- **THEN** the event is rejected with a reason that names the field

### Requirement: Sensitive content is never recorded
The system SHALL NOT accept or store prompts, model responses, code, file contents, command arguments,
environment variables or credentials in any event field.

#### Scenario: Prompt text is not kept
- **WHEN** an event arrives with a "prompt" field containing the user's message
- **THEN** no part of that message appears in the accepted event

#### Scenario: Secret-looking status label is rejected
- **WHEN** an event arrives with a status label that looks like an API key, such as one starting with "sk-"
- **THEN** the event is rejected with a reason that does not repeat the value

### Requirement: Validation errors are safe to display
A rejection SHALL report which field failed and why, and SHALL NOT include the rejected value itself.

#### Scenario: Rejection message omits the value
- **WHEN** an event is rejected because its agent id contains a space
- **THEN** the reason names the agent id field and the rule it broke
- **AND** the reason does not contain the submitted agent id
