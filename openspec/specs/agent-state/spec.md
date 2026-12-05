# agent-state Specification

## Purpose

Describes what each agent is doing right now, as the office shows it: working, waiting for you, handing off,
done, idle or off shift. It also covers how the office decides when an agent has gone quiet, and what it shows
when one agent is busy in several projects at once. The technical rules live in the change's design document.

## Requirements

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

### Requirement: Scheduled shifts
When a scheduled agent's shift starts, the office SHALL show it thinking. When the shift ends, the office SHALL
show it off shift.

#### Scenario: The shift ends
- **WHEN** the Inbox Manager finishes its promo sweep
- **THEN** the office shows the Inbox Manager off shift

### Requirement: Going quiet
An agent that has been thinking or handing off with no news for 5 minutes SHALL show as idle. An agent using a
tool with no news for 30 minutes SHALL show as idle. An agent that is done SHALL show as idle after 60 seconds.
An agent waiting for you SHALL keep waiting, however long it takes.

#### Scenario: A quiet thinker goes idle
- **WHEN** an agent has been thinking for 5 minutes with no news
- **THEN** the office shows it as idle

#### Scenario: A long test run stays visible
- **WHEN** an agent has been using a tool for 20 minutes with no news
- **THEN** the office still shows it using the tool

#### Scenario: Waiting for you never times out
- **WHEN** an agent has been waiting for you for 2 hours
- **THEN** the office still shows it waiting for you

### Requirement: One status per agent, most urgent first
When an agent is active in several projects, the office SHALL show the most urgent status, in this order:
waiting for you, using a tool, thinking, handing off, done, idle, off shift. The project shown SHALL be the one
behind that status.

#### Scenario: Waiting for you wins
- **WHEN** the Builder is using a tool in Mobile App and waiting for you in Parks & Recs
- **THEN** the office shows the Builder waiting for you, in Parks & Recs

### Requirement: Repeated and late news
News the office has already seen SHALL be ignored. News that arrives late, after something newer about the same
session, SHALL NOT turn the clock back.

#### Scenario: The same news twice
- **WHEN** the same activity note arrives twice
- **THEN** the second copy changes nothing

#### Scenario: Late news does not turn the clock back
- **WHEN** a session is done and an older note about starting a tool arrives
- **THEN** the session stays done

### Requirement: Same history, same picture
Given the same history of activity and the same time of day, the office SHALL always show the same thing.

#### Scenario: Replaying gives the same picture
- **WHEN** a recorded day of activity is replayed twice at the same time
- **THEN** both replays show every agent in the same state
