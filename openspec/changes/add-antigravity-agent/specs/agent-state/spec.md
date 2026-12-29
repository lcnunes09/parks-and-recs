## ADDED Requirements

### Requirement: Antigravity sessions sit on the shared team by role
Antigravity sessions SHALL share the same eight roles and teammates as Claude Code. A named role sits on
that role's teammate; when busy with any tool, concurrent work gets a distinct extra teammate using the
same seating order, limits, and quiet rules. Untagged sessions sit on the Generalist holding place with a
role picker. Antigravity tools SHALL show matching desk icons, effects, and plain-language labels.

#### Scenario: Antigravity Builder sits at Leo's desk
- **WHEN** an Antigravity session starts with the role Builder and Leo is free
- **THEN** the office shows that session at Leo's desk

#### Scenario: Two parallel Antigravity Builders get two named teammates
- **WHEN** two Antigravity sessions start with the role Builder at the same time
- **THEN** the first sits on Leo and the second sits on an extra Builder teammate with a distinct name and look

#### Scenario: Claude Code and Antigravity Builders running together get separate desks
- **WHEN** Leo is running a Claude Code Builder session and an Antigravity Builder session starts
- **THEN** the Antigravity session sits on an extra Builder teammate instead of replacing Leo's work

#### Scenario: An untagged Antigravity session sits on Sam and lets the owner pick a role
- **WHEN** an Antigravity session starts without a role tag
- **THEN** the office holds it on Sam marked as having no role yet, with a way for the owner to choose a role

#### Scenario: Antigravity tools show matching desk icons and effects
- **WHEN** an Antigravity session edits a file or runs a command
- **THEN** the office shows the matching editing or command icon, desk effect, and plain-language status line

## MODIFIED Requirements

### Requirement: Asking you a question means waiting for you
When an agent asks the owner a question during a turn, using one of the dedicated asking steps (a decision
card, Claude's question tool, or Antigravity's question tool), and then ends that turn, the office SHALL show
it waiting for you, with the line "Asked you a question", instead of replied. It SHALL keep waiting until a
new prompt reaches that session, the agent starts working again, or the session ends. A turn that ends
without such a step SHALL still show as replied.

#### Scenario: A decision card puts the thread in Needs you
- **WHEN** a cloud thread posts a decision card, sends a short message and ends its turn
- **THEN** the office shows its agent waiting for you, with the line "Asked you a question"

#### Scenario: Claude's question tool counts too
- **WHEN** a session on the owner's computer uses Claude's question tool and its turn ends
- **THEN** the office shows its agent waiting for you

#### Scenario: Antigravity's question tool puts the teammate in Needs you
- **WHEN** an Antigravity session uses its dedicated question tool and its turn ends
- **THEN** the office shows its teammate waiting for you, with the line "Asked you a question"

#### Scenario: Answering clears it
- **WHEN** the owner answers and the thread receives her answer as a new prompt
- **THEN** the office shows the agent thinking, no longer waiting for you

#### Scenario: Answering Antigravity's question clears Needs you
- **WHEN** the owner answers and the Antigravity session receives the answer as a new prompt
- **THEN** the office shows the teammate thinking, no longer waiting for you

#### Scenario: An ordinary reply is still a reply
- **WHEN** a thread ends its turn without using an asking step, even if its message ends with a question
- **THEN** the office shows its agent replied, not waiting for you

#### Scenario: An ordinary Antigravity reply stays a reply
- **WHEN** an Antigravity session finishes its turn without using its question tool, even if the answer contains a question
- **THEN** the office shows its teammate replied, not waiting for you

#### Scenario: The question is remembered only for that turn
- **WHEN** a thread asked a question in one turn, got an answer, and ends its next turn without asking
- **THEN** the office shows its agent replied

#### Scenario: Waiting on a question never times out
- **WHEN** an agent has been waiting on a question for 10 hours
- **THEN** the office still shows it waiting for you
