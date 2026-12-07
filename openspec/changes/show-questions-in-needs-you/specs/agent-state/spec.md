# Spec Delta

## ADDED Requirements

### Requirement: Asking you a question means waiting for you
When an agent asks the owner a question during a turn, using one of the dedicated asking steps (a decision
card, or Claude's question tool), and then ends that turn, the office SHALL show it waiting for you, with the
line "Asked you a question", instead of replied. It SHALL keep waiting until a new prompt reaches that session,
the agent starts working again, or the session ends. A turn that ends without such a step SHALL still show as
replied.

#### Scenario: A decision card puts the thread in Needs you
- **WHEN** a cloud thread posts a decision card, sends a short message and ends its turn
- **THEN** the office shows its agent waiting for you, with the line "Asked you a question"

#### Scenario: Claude's question tool counts too
- **WHEN** a session on the owner's computer uses Claude's question tool and its turn ends
- **THEN** the office shows its agent waiting for you

#### Scenario: Answering clears it
- **WHEN** the owner answers and the thread receives her answer as a new prompt
- **THEN** the office shows the agent thinking, no longer waiting for you

#### Scenario: An ordinary reply is still a reply
- **WHEN** a thread ends its turn without using an asking step, even if its message ends with a question
- **THEN** the office shows its agent replied, not waiting for you

#### Scenario: The question is remembered only for that turn
- **WHEN** a thread asked a question in one turn, got an answer, and ends its next turn without asking
- **THEN** the office shows its agent replied

#### Scenario: Waiting on a question never times out
- **WHEN** an agent has been waiting on a question for 10 hours
- **THEN** the office still shows it waiting for you
