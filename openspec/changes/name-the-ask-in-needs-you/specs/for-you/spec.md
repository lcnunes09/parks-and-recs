# Spec Delta

## ADDED Requirements

### Requirement: For you uses the same shape as Needs you
Every For you entry SHALL show the thread, the kind of item, one plain line saying what to do, and one button
to the place to do it, in the same order and style as Needs you. The kind SHALL be "Look at this pull request"
when the session opened a pull request this turn, otherwise "Read the reply". For you entries SHALL always be
listed after every Needs you entry, newest first.

#### Scenario: A reply
- **WHEN** a thread titled "Draft the release notes" ends its turn with a reply and opened no pull request
- **THEN** its entry shows "Draft the release notes", the label "Read the reply", and a line saying to read it in the thread
- **AND** its button opens the thread when the office has its address

#### Scenario: A pull request was opened
- **WHEN** a session opens a pull request and ends its turn
- **THEN** its entry is labelled "Look at this pull request" and its button opens that pull request
- **AND** the entry does not say the pull request is ready to merge

#### Scenario: For you never outranks Needs you
- **WHEN** one agent only replied and another waits for permission
- **THEN** the agent waiting for permission is listed above the reply
