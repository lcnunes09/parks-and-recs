# Spec Delta

## MODIFIED Requirements

### Requirement: Going quiet
An agent that has been thinking or handing off with no news for 5 minutes SHALL show as idle. An agent using a
tool with no news for 30 minutes SHALL show as idle. An agent that is done SHALL show as idle after 60 seconds. An
agent waiting for you SHALL keep waiting while its thread is live, but after 4 hours with no news its ask SHALL move
to the Archive (see `office-view`), which is not the same as idle and does not delete it.

#### Scenario: A quiet thinker goes idle
- **WHEN** an agent has been thinking for 5 minutes with no news
- **THEN** the office shows it as idle

#### Scenario: A long test run stays visible
- **WHEN** an agent has been using a tool for 20 minutes with no news
- **THEN** the office still shows it using the tool

#### Scenario: Waiting for you never times out
- **WHEN** an agent has been waiting for you for 2 hours
- **THEN** the office still shows it waiting for you

#### Scenario: A very old ask is archived
- **WHEN** an agent has been waiting for you for 4 hours with no news from its thread
- **THEN** the ask moves to the Archive and no longer counts as waiting
