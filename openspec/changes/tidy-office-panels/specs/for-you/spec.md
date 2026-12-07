## MODIFIED Requirements

### Requirement: The model
The agent card SHALL show the model each session runs on, in plain words such as "Opus 5", and the model the
roster declares when the two differ. When the hooks did not say but the session's log names the model, the card
SHALL use that and say it came from the session log. When neither said, it SHALL say "Not reported", and SHALL
NOT present the roster's model as the model the session runs on.

#### Scenario: Which model
- **WHEN** a session starts on claude-opus-5
- **THEN** the agent's card says "Started on Opus 5"

#### Scenario: A cloud thread that does not say
- **WHEN** a cloud thread sends no model, its session log shows Opus 5.5 and the roster sets Sonnet 5.5
- **THEN** Sam's card says "Opus 5.5 (from the session log)" everywhere it names his model, with the "Not approved"
  chip, and never "Sonnet 5.5 (team default)"

## ADDED Requirements

### Requirement: Where the answer is
A For you entry and the agent's card SHALL say where to read the answer. For a Claude cloud thread that told the
office its thread, they SHALL offer "Open the thread", which opens that thread on claude.ai. When the office does
not know where the answer is, they SHALL say so in words and SHALL NOT show a button that does nothing.

#### Scenario: A cloud thread replied
- **WHEN** Sam replies in a Claude project thread that told the office its thread
- **THEN** his For you entry and card show "Open the thread", and choosing it opens that thread on claude.ai

#### Scenario: Unknown place
- **WHEN** a session replied without saying where it runs
- **THEN** the For you entry says the answer is in that session, with no "Open the thread" button
