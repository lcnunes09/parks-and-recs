## ADDED Requirements

### Requirement: Report from any start folder
A cloud session SHALL report to your relay whether it opens inside the Parks & Recs repository or in the folder
above it (as threads in a Claude project do), once the environment's setup script carries the setup line. Each
session SHALL report each moment once: a session that opens inside the repository SHALL NOT also report
through the setup line's hooks.

#### Scenario: A project thread
- **WHEN** a thread in your Claude project opens in the folder above the repository and runs a tool
- **THEN** the relay holds one note saying so, and the thread shows on the patio

#### Scenario: A session opened inside the repository
- **WHEN** a cloud session opens inside the repository, in an environment that has the setup line
- **THEN** each moment reaches the relay once, not twice

#### Scenario: No setup line
- **WHEN** the environment's setup script doesn't have the setup line
- **THEN** sessions that open inside the repository still report as before, and nothing breaks

#### Scenario: Setting up again
- **WHEN** the setup line runs a second time, or the folder above already has other settings
- **THEN** the other settings are kept and the reporter is set up once, not twice
