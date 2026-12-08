## ADDED Requirements

### Requirement: Whose words each fact is
A hired agent's card SHALL mark each fact as "from the creator's introduction", "heard from its notes" or
"Unknown". What the creator says it may do SHALL be shown as the creator's words and SHALL say that the office does
not enforce it. The instructions it starts with SHALL read "Unknown" unless the office can read them.

#### Scenario: Card of a new hire
- **WHEN** the owner opens a hired agent's card before its first run
- **THEN** name, job, model and permissions are marked as the creator's words, "Last heard" says "Never", and the instructions say "Unknown"

#### Scenario: After the first run
- **WHEN** the agent has reported a model
- **THEN** the card shows the model as "heard from its notes"
