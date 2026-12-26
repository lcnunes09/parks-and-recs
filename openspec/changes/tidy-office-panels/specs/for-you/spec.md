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
