## MODIFIED Requirements

### Requirement: Going quiet
An agent that has been thinking or handing off with no news for 5 minutes SHALL show as idle. An agent using a
tool with no news for 30 minutes SHALL show as idle; for a session in the cloud this SHALL be 10 minutes. An
agent that is done SHALL show as idle after 60 seconds. An agent waiting for you SHALL keep waiting, however
long it takes.

#### Scenario: A quiet thinker goes idle
- **WHEN** an agent has been thinking for 5 minutes with no news
- **THEN** the office shows it as idle

#### Scenario: A long test run stays visible
- **WHEN** an agent on your computer has been using a tool for 20 minutes with no news
- **THEN** the office still shows it using the tool

#### Scenario: A silent cloud thread stops looking busy
- **WHEN** a cloud session has been using a tool for 10 minutes with no news
- **THEN** the office shows that agent as idle

#### Scenario: A long cloud run comes back
- **WHEN** a cloud session shown as idle after 10 quiet minutes sends a new note
- **THEN** the office shows the new state at once

#### Scenario: Waiting for you never times out
- **WHEN** an agent has been waiting for you for 2 hours
- **THEN** the office still shows it waiting for you

### Requirement: Repeated and late news
News the office has already seen SHALL be ignored. News that arrives late, after something newer about the same
session, SHALL NOT turn the clock back. When two notes about one session carry the same moment, a note that a
turn or session ended SHALL NOT be undone by a note about a tool.

#### Scenario: The same news twice
- **WHEN** the same activity note arrives twice
- **THEN** the second copy changes nothing

#### Scenario: Late news does not turn the clock back
- **WHEN** a session is done and an older note about starting a tool arrives
- **THEN** the session stays done

#### Scenario: Same moment, the end wins
- **WHEN** a Replied note and a "tool finished" note carry the same moment and "tool finished" arrives second
- **THEN** the session stays Replied
