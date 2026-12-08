## ADDED Requirements

### Requirement: Hired agents follow the same states
A hired agent SHALL be thinking, using a tool, waiting for the owner, done, idle or off shift by the same rules as
the rest of the team, and a scheduled hired agent SHALL be off shift between runs. A hired agent SHALL never be
shown working without a note that says so.

#### Scenario: A run starts and ends
- **WHEN** a hired scheduled agent's run starts and later ends
- **THEN** it shows thinking, then off shift

### Requirement: The same team on every computer
A hire or a let-go SHALL appear on every computer's office within about a minute, and SHALL survive restarting any
office, without editing a file or restarting.

#### Scenario: Second computer
- **WHEN** the owner hires an agent from the office on her first computer
- **THEN** the office on her second computer shows it at the same desk

### Requirement: Desks for hires
A hired agent SHALL keep the same desk for as long as it is hired. When no desk is free the office SHALL say so on
the request and SHALL NOT hire.

#### Scenario: No free desk
- **WHEN** every desk is taken
- **THEN** the Hire button is unavailable and the request says no desk is free
