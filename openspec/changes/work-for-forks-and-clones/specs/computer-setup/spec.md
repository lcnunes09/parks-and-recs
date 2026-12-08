## ADDED Requirements

### Requirement: Setup works from any copy
The setup line in the guides SHALL have a place for your own GitHub name, and the setup command, when run from
inside a copy, SHALL use that copy's own project rather than the original.

#### Scenario: Setup from a fork
- **WHEN** you run the setup command inside a copy cloned from your fork
- **THEN** it updates and installs from your fork

### Requirement: New office or joining one
On a computer that has no office settings yet, setup SHALL first ask whether this computer is joining an office
you already have or starting its own, and SHALL ask the relay questions only when joining. It SHALL remember
the answer and SHALL NOT ask again on that computer.

#### Scenario: Joining your office
- **WHEN** you answer "joining"
- **THEN** setup asks for your relay address and keys and gives the computer its own name, so it appears in your
  shared office

#### Scenario: Starting its own
- **WHEN** you answer "starting its own"
- **THEN** setup asks nothing about a relay, the office runs on its own, and the report says how to add a relay
  later

#### Scenario: A finished computer
- **WHEN** you run setup on a computer that already has its answer
- **THEN** it is not asked again
