## ADDED Requirements

### Requirement: Outside tools are marked
An agent that works through a tool other than Claude Code SHALL carry a badge naming that tool on its name tag,
with a text label for screen readers, and its card SHALL say "Runs in: <tool>". Its model SHALL be shown as the
tool reported it, and SHALL NOT be judged against the model rule for the Claude team. The office SHALL never ask
for or keep that tool's keys.

#### Scenario: Codex badge
- **WHEN** you look at the Codex teammate's name tag
- **THEN** it shows the Codex badge, read aloud as "Runs in OpenAI Codex"

#### Scenario: Codex model on the card
- **WHEN** a Codex session reported a GPT model
- **THEN** the card says "Runs in: OpenAI Codex" and names that model, with no warning about the team model rule

#### Scenario: No key asked for
- **WHEN** you connect Codex to the office
- **THEN** nothing asks for an OpenAI key, and the office's settings hold none
