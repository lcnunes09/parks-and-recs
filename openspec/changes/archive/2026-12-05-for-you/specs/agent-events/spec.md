# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
