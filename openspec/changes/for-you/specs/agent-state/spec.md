# Spec Delta

## MODIFIED Requirements

### Requirement: What an agent can be doing
Each agent SHALL show exactly one of these at a time: idle, thinking, using a tool, waiting for you, handing
off to a helper, replied, done, or off shift. The office SHALL also show which project it is about and, while the agent
uses a tool, which tool.

#### Scenario: A new agent starts idle
- **WHEN** an agent is on the team but has not done anything yet
- **THEN** the office shows it as idle, or off shift if it is a scheduled agent

### Requirement: Activity moves the agent
The office SHALL update an agent as its work happens: a new session makes it idle, a prompt from you makes it
thinking, a tool starting makes it use that tool, a tool finishing makes it thinking again, a request for your
attention or approval makes it wait for you, a helper starting makes it hand off, a helper finishing makes it
thinking, finishing a turn with an answer for you makes it replied, and the session ending makes it done.

#### Scenario: Using a tool shows the tool
- **WHEN** the Builder is thinking and starts using the "Bash" tool
- **THEN** the office shows the Builder using a tool, and that the tool is "Bash"

#### Scenario: Waiting for your permission
- **WHEN** an agent asks for your approval
- **THEN** the office shows it waiting for you

#### Scenario: Work resumes after you approve
- **WHEN** an agent that was waiting for you starts using a tool
- **THEN** the office shows it using the tool again

#### Scenario: A reply is not the end
- **WHEN** an agent finishes its turn with an answer for you
- **THEN** the office shows it replied, not done
