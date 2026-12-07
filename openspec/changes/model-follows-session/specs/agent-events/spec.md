## ADDED Requirements

### Requirement: The model follows the latest answer
A note that ends a turn MAY name the model that wrote the session's latest answer. The office SHALL show that
model for the session from then on, in place of the model the session started on. A session that has not
answered yet SHALL keep the model it started on. A note that names no latest model SHALL leave the shown model
as it was. A model name that is not a plain model id SHALL be dropped and the rest of the note kept.

#### Scenario: A session that switched to a smaller model
- **WHEN** a session started on claude-opus-5-5 and its latest answer was written by claude-sonnet-5-5
- **THEN** the office shows claude-sonnet-5-5 for that session

#### Scenario: A session that switched to a bigger model
- **WHEN** a session started on claude-sonnet-5-5 and its latest answer was written by claude-opus-5-5
- **THEN** the office shows claude-opus-5-5 for that session

#### Scenario: No answer yet
- **WHEN** a session has only just started on claude-sonnet-5-5
- **THEN** the office shows claude-sonnet-5-5

#### Scenario: A helper does not change its starter
- **WHEN** a helper's latest answer was written by claude-haiku-5-5 while its starter's latest answer came from claude-sonnet-5-5
- **THEN** the starter still shows claude-sonnet-5-5

#### Scenario: Only the model name is shared
- **WHEN** the office reads the session's log for the latest model
- **THEN** the note carries the model name and no prompt, reply, code or path
