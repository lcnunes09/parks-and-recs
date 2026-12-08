# Spec Delta

## ADDED Requirements

### Requirement: Extras speak in their own voice
An extra SHALL say short lines when they arrive, while they work or sit with others, and when they leave, in the
voice of their trait. The lines SHALL cost 0 tokens, SHALL name the thread by its plain title, and SHALL NOT contain
a command, a file name or any message text.

#### Scenario: Arrival
- **WHEN** an extra builder joins for a thread
- **THEN** a line from them appears in the chat saying they joined for that thread, in their trait's voice

#### Scenario: Leaving
- **WHEN** their thread ends
- **THEN** a line from them says they are finished and leaving, in their trait's voice

#### Scenario: A different trait
- **WHEN** two extras with different traits leave
- **THEN** their lines word it differently and say the same facts

#### Scenario: Repeatable
- **WHEN** the same seed is used twice
- **THEN** the same lines are chosen, so tests can check them
